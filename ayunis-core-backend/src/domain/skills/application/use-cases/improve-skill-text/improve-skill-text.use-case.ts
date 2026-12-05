import { Injectable, Logger } from '@nestjs/common';
import type { UUID } from 'crypto';
import { HandleUnexpectedErrors } from 'src/common/decorators/handle-unexpected-errors.decorator';
import { ContextService } from 'src/common/context/services/context.service';
import { getRequiredUserContext } from 'src/common/context/required-context';
import type { InferenceResponse } from 'src/domain/models/application/models/inference-response';
import { InferenceFailedError } from 'src/domain/models/application/models.errors';
import { GetInferenceCommand } from 'src/domain/models/application/use-cases/get-inference/get-inference.command';
import { GetInferenceUseCase } from 'src/domain/models/application/use-cases/get-inference/get-inference.use-case';
import { LanguageModel } from 'src/domain/models/domain/models/language.model';
import { ModelToolChoice } from 'src/domain/models/domain/value-objects/model-tool-choice.enum';
import { Attribution } from 'src/domain/usage/domain/value-objects/attribution';
import { UsageCategory } from 'src/domain/usage/domain/value-objects/usage-category.enum';
import {
  reportedTokens,
  TokenPricing,
} from 'src/iam/quotas/application/models/call-pricing';
import { InferenceAdmissionGuard } from 'src/iam/quotas/application/services/inference-admission-guard.service';
import { PaidCallBilling } from 'src/iam/quotas/application/services/paid-call-billing.service';
import { IncrementTrialMessagesCommand } from 'src/iam/trials/application/use-cases/increment-trial-messages/increment-trial-messages.command';
import { IncrementTrialMessagesUseCase } from 'src/iam/trials/application/use-cases/increment-trial-messages/increment-trial-messages.use-case';
import { SkillTextModelResolver } from 'src/domain/skills/application/services/skill-text-model-resolver.service';
import { SkillAuthorizationService } from 'src/domain/skills/application/services/skill-authorization.service';
import {
  SkillTextImprovementFailedError,
  UnexpectedSkillError,
} from 'src/domain/skills/application/skills.errors';
import { ImproveSkillTextCommand } from './improve-skill-text.command';
import { buildImproveSkillTextPrompt } from './improve-skill-text.prompt';
import { normalizeSkillText } from 'src/domain/skills/application/util/normalize-skill-text.helper';

@Injectable()
export class ImproveSkillTextUseCase {
  private readonly logger = new Logger(ImproveSkillTextUseCase.name);

  constructor(
    private readonly modelResolver: SkillTextModelResolver,
    private readonly inferenceAdmissionGuard: InferenceAdmissionGuard,
    private readonly paidCalls: PaidCallBilling,
    private readonly incrementTrialMessagesUseCase: IncrementTrialMessagesUseCase,
    private readonly getInferenceUseCase: GetInferenceUseCase,
    private readonly contextService: ContextService,
    private readonly authorization: SkillAuthorizationService,
  ) {}

  @HandleUnexpectedErrors(UnexpectedSkillError)
  async execute(command: ImproveSkillTextCommand): Promise<string> {
    this.logger.log({ field: command.field }, 'improveSkillText');

    const { userId, orgId } = getRequiredUserContext(this.contextService);
    await this.authorization.requireTextImprovement(command.workspaceId);
    const { model } = await this.modelResolver.resolve(orgId, userId);
    await this.inferenceAdmissionGuard.preflight({ userId, orgId }, model);
    const response = await this.paidCalls.call(
      {
        organizationId: orgId,
        attribution: Attribution.user(userId),
        category: UsageCategory.CHAT,
      },
      TokenPricing.of(model),
      () => {
        if (command.consumeTrialMessage) this.consumeTrialMessage(orgId);
        return this.getInferenceUseCase.execute(
          this.buildInferenceCommand(command, model),
        );
      },
      (reply) => reportedTokens(reply.meta),
      {
        missingUsage: () =>
          new SkillTextImprovementFailedError({
            field: command.field,
            reason: 'paid model call reported no usage',
          }),
      },
    );
    const improved = normalizeSkillText(textOf(response));
    if (!improved) {
      throw new SkillTextImprovementFailedError({ field: command.field });
    }
    return improved;
  }

  // The inference accepts a reply cut off at the token limit so that its
  // tokens are billed; the rewrite itself is refused.
  private buildInferenceCommand(
    command: ImproveSkillTextCommand,
    model: LanguageModel,
  ): GetInferenceCommand {
    const text = buildImproveSkillTextPrompt(command);
    return new GetInferenceCommand({
      model,
      messages: [{ role: 'user', content: [{ type: 'text', text }] }],
      tools: [],
      toolChoice: ModelToolChoice.AUTO,
      acceptTokenLimitCompletion: true,
    });
  }

  // Fire-and-forget like send-message: a rewrite admitted on trial capacity
  // counts against the trial cap, but trial accounting must never delay or
  // fail the rewrite itself.
  private consumeTrialMessage(orgId: UUID): void {
    this.incrementTrialMessagesUseCase
      .execute(new IncrementTrialMessagesCommand(orgId))
      .catch((error: unknown) => {
        this.logger.error(
          {
            orgId,
            error: error instanceof Error ? error.message : String(error),
          },
          'Failed to increment trial messages',
        );
      });
  }
}

function textOf(response: InferenceResponse): string {
  if (response.finishReason === 'length') {
    throw new InferenceFailedError(
      'Model response was truncated (reached the maximum token limit)',
    );
  }
  return response.content
    .filter((content) => content.type === 'text')
    .map((content) => content.text)
    .join('');
}
