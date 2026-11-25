import { Injectable, Logger } from '@nestjs/common';
import type { UUID } from 'crypto';
import { HandleUnexpectedErrors } from 'src/common/decorators/handle-unexpected-errors.decorator';
import { ContextService } from 'src/common/context/services/context.service';
import { getRequiredUserContext } from 'src/common/context/required-context';
import { stripWrappingQuotes } from 'src/common/util/strip-wrapping-quotes';
import type { InferenceResponse } from 'src/domain/models/application/models/inference-response';
import { InferenceFailedError } from 'src/domain/models/application/models.errors';
import { GetInferenceCommand } from 'src/domain/models/application/use-cases/get-inference/get-inference.command';
import { GetInferenceUseCase } from 'src/domain/models/application/use-cases/get-inference/get-inference.use-case';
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
import {
  RoutinePromptImprovementFailedError,
  UnexpectedRoutineError,
} from 'src/domain/routines/application/routines.errors';
import { RoutineModelService } from 'src/domain/routines/application/services/routine-model.service';
import { ImproveRoutinePromptCommand } from './improve-routine-prompt.command';
import { buildImproveRoutinePromptPrompt } from './improve-routine-prompt.prompt';

/**
 * Rewrites a draft routine task without saving it, as one paid call admitted
 * and billed like the skill text improver.
 */
@Injectable()
export class ImproveRoutinePromptUseCase {
  private readonly logger = new Logger(ImproveRoutinePromptUseCase.name);

  constructor(
    private readonly routineModelService: RoutineModelService,
    private readonly inferenceAdmissionGuard: InferenceAdmissionGuard,
    private readonly paidCalls: PaidCallBilling,
    private readonly incrementTrialMessagesUseCase: IncrementTrialMessagesUseCase,
    private readonly getInferenceUseCase: GetInferenceUseCase,
    private readonly contextService: ContextService,
  ) {}

  @HandleUnexpectedErrors(UnexpectedRoutineError)
  async execute(command: ImproveRoutinePromptCommand): Promise<string> {
    this.logger.log('improveRoutinePrompt');

    const { userId, orgId } = getRequiredUserContext(this.contextService);
    const model = await this.routineModelService.forPromptImprovement();
    await this.inferenceAdmissionGuard.preflight({ userId, orgId }, model);
    const text = buildImproveRoutinePromptPrompt(command);
    const response = await this.paidCalls.call(
      {
        organizationId: orgId,
        attribution: Attribution.user(userId),
        category: UsageCategory.CHAT,
      },
      TokenPricing.of(model),
      () => {
        if (command.consumeTrialMessage) this.consumeTrialMessage(orgId);
        // A reply cut off at the token limit is accepted so that its tokens
        // are billed; the rewrite itself is refused below.
        return this.getInferenceUseCase.execute(
          new GetInferenceCommand({
            model,
            messages: [{ role: 'user', content: [{ type: 'text', text }] }],
            tools: [],
            toolChoice: ModelToolChoice.AUTO,
            acceptTokenLimitCompletion: true,
          }),
        );
      },
      (reply) => reportedTokens(reply.meta),
      {
        missingUsage: () =>
          new RoutinePromptImprovementFailedError({
            reason: 'paid model call reported no usage',
          }),
      },
    );
    const improved = stripWrappingQuotes(textOf(response));
    if (!improved) {
      throw new RoutinePromptImprovementFailedError();
    }
    return improved;
  }

  // Fire-and-forget like send-message: trial accounting must never delay or
  // fail the rewrite itself.
  private consumeTrialMessage(orgId: UUID): void {
    this.incrementTrialMessagesUseCase
      .execute(new IncrementTrialMessagesCommand(orgId))
      .catch((error: unknown) => {
        this.logger.error(
          { orgId, err: error as Error },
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
