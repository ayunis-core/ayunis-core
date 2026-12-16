import { Injectable, Logger } from '@nestjs/common';
import { HandleUnexpectedErrors } from 'src/common/decorators/handle-unexpected-errors.decorator';
import { ContextService } from 'src/common/context/services/context.service';
import { getRequiredUserContext } from 'src/common/context/required-context';
import type { InferenceResponse } from 'src/domain/models/application/models/inference-response.model';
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
} from 'src/iam/quotas/application/models/call-pricing.model';
import type { Billing } from 'src/iam/quotas/application/models/billing.model';
import { AdmitPaidCallCommand } from 'src/iam/quotas/application/use-cases/admit-paid-call/admit-paid-call.command';
import { AdmitPaidCallUseCase } from 'src/iam/quotas/application/use-cases/admit-paid-call/admit-paid-call.use-case';
import { CheckFairUseQuery } from 'src/iam/quotas/application/use-cases/check-fair-use/check-fair-use.query';
import { CheckFairUseUseCase } from 'src/iam/quotas/application/use-cases/check-fair-use/check-fair-use.use-case';
import { RecordPaidCallCommand } from 'src/iam/quotas/application/use-cases/record-paid-call/record-paid-call.command';
import { RecordPaidCallUseCase } from 'src/iam/quotas/application/use-cases/record-paid-call/record-paid-call.use-case';
import { SkillTextModelResolver } from 'src/domain/skills/application/services/skill-text-model-resolver.service';
import { SkillAuthorizationService } from 'src/domain/skills/application/services/skill-authorization.service';
import {
  SkillTextImprovementFailedError,
  UnexpectedSkillError,
} from 'src/domain/skills/application/skills.errors';
import { ImproveSkillTextCommand } from './improve-skill-text.command';
import { buildImproveSkillTextPrompt } from 'src/domain/skills/application/util/improve-skill-text-prompt.util';
import { stripWrappingQuotes } from 'src/common/util/strip-wrapping-quotes';

@Injectable()
export class ImproveSkillTextUseCase {
  private readonly logger = new Logger(ImproveSkillTextUseCase.name);

  constructor(
    private readonly modelResolver: SkillTextModelResolver,
    private readonly checkFairUseUseCase: CheckFairUseUseCase,
    private readonly admitPaidCallUseCase: AdmitPaidCallUseCase,
    private readonly recordPaidCallUseCase: RecordPaidCallUseCase,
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
    await this.checkFairUseUseCase.execute(
      new CheckFairUseQuery({ userId, orgId }, TokenPricing.of(model)),
    );
    const response = await this.callBilled(command, model, {
      organizationId: orgId,
      attribution: Attribution.user(userId),
      category: UsageCategory.CHAT,
    });
    const improved = stripWrappingQuotes(textOf(response));
    if (!improved) {
      throw new SkillTextImprovementFailedError({ field: command.field });
    }
    return improved;
  }

  private async callBilled(
    command: ImproveSkillTextCommand,
    model: LanguageModel,
    billing: Billing,
  ): Promise<InferenceResponse> {
    const pricing = TokenPricing.of(model);
    await this.admitPaidCallUseCase.execute(
      new AdmitPaidCallCommand(billing, pricing),
    );
    const response = await this.getInferenceUseCase.execute(
      this.buildInferenceCommand(command, model),
    );
    await this.recordPaidCallUseCase.execute(
      new RecordPaidCallCommand({
        billing,
        pricing,
        quantities: reportedTokens(response.meta),
        missingUsage: () =>
          new SkillTextImprovementFailedError({
            field: command.field,
            reason: 'paid model call reported no usage',
          }),
      }),
    );
    return response;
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
