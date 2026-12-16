import { Injectable, Logger } from '@nestjs/common';
import { HandleUnexpectedErrors } from 'src/common/decorators/handle-unexpected-errors.decorator';
import { ContextService } from 'src/common/context/services/context.service';
import { getRequiredUserContext } from 'src/common/context/required-context';
import { stripWrappingQuotes } from 'src/common/util/strip-wrapping-quotes';
import type { InferenceResponse } from 'src/domain/models/application/models/inference-response.model';
import { InferenceFailedError } from 'src/domain/models/application/models.errors';
import { GetInferenceCommand } from 'src/domain/models/application/use-cases/get-inference/get-inference.command';
import { GetInferenceUseCase } from 'src/domain/models/application/use-cases/get-inference/get-inference.use-case';
import type { LanguageModel } from 'src/domain/models/domain/models/language.model';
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
import {
  RoutinePromptImprovementFailedError,
  UnexpectedRoutineError,
} from 'src/domain/routines/application/routines.errors';
import { RoutineModelService } from 'src/domain/routines/application/services/routine-model.service';
import { ImproveRoutinePromptCommand } from './improve-routine-prompt.command';
import { buildImproveRoutinePromptPrompt } from 'src/domain/routines/application/util/improve-routine-prompt.util';

/**
 * Rewrites a draft routine task without saving it, as one paid call admitted
 * and billed like the skill text improver.
 */
@Injectable()
export class ImproveRoutinePromptUseCase {
  private readonly logger = new Logger(ImproveRoutinePromptUseCase.name);

  constructor(
    private readonly routineModelService: RoutineModelService,
    private readonly checkFairUseUseCase: CheckFairUseUseCase,
    private readonly admitPaidCallUseCase: AdmitPaidCallUseCase,
    private readonly recordPaidCallUseCase: RecordPaidCallUseCase,
    private readonly getInferenceUseCase: GetInferenceUseCase,
    private readonly contextService: ContextService,
  ) {}

  @HandleUnexpectedErrors(UnexpectedRoutineError)
  async execute(command: ImproveRoutinePromptCommand): Promise<string> {
    this.logger.log('improveRoutinePrompt');

    const { userId, orgId } = getRequiredUserContext(this.contextService);
    const model = await this.routineModelService.forPromptImprovement();
    await this.checkFairUseUseCase.execute(
      new CheckFairUseQuery({ userId, orgId }, TokenPricing.of(model)),
    );
    const response = await this.callBilled(
      buildImproveRoutinePromptPrompt(command),
      model,
      {
        organizationId: orgId,
        attribution: Attribution.user(userId),
        category: UsageCategory.CHAT,
      },
    );
    const improved = stripWrappingQuotes(textOf(response));
    if (!improved) {
      throw new RoutinePromptImprovementFailedError();
    }
    return improved;
  }

  // A reply cut off at the token limit is accepted so that its tokens are
  // billed; `execute` refuses the rewrite itself.
  private async callBilled(
    text: string,
    model: LanguageModel,
    billing: Billing,
  ): Promise<InferenceResponse> {
    const pricing = TokenPricing.of(model);
    await this.admitPaidCallUseCase.execute(
      new AdmitPaidCallCommand(billing, pricing),
    );
    const response = await this.getInferenceUseCase.execute(
      new GetInferenceCommand({
        model,
        messages: [{ role: 'user', content: [{ type: 'text', text }] }],
        tools: [],
        toolChoice: ModelToolChoice.AUTO,
        acceptTokenLimitCompletion: true,
      }),
    );
    await this.recordPaidCallUseCase.execute(
      new RecordPaidCallCommand({
        billing,
        pricing,
        quantities: reportedTokens(response.meta),
        missingUsage: () =>
          new RoutinePromptImprovementFailedError({
            reason: 'paid model call reported no usage',
          }),
      }),
    );
    return response;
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
