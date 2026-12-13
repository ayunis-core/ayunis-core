import { Injectable } from '@nestjs/common';
import type { UUID } from 'crypto';
import type { InferenceResponse } from 'src/domain/models/application/models/inference-response.model';
import { GetInferenceCommand } from 'src/domain/models/application/use-cases/get-inference/get-inference.command';
import { GetInferenceUseCase } from 'src/domain/models/application/use-cases/get-inference/get-inference.use-case';
import type { LanguageModel } from 'src/domain/models/domain/models/language.model';
import { ModelToolChoice } from 'src/domain/models/domain/value-objects/model-tool-choice.enum';
import { RecordingSummaryGenerationFailedError } from 'src/domain/recordings/application/recordings.errors';
import type {
  OrganizationAttribution,
  UserAttribution,
} from 'src/domain/usage/domain/value-objects/attribution';
import { UsageCategory } from 'src/domain/usage/domain/value-objects/usage-category.enum';
import type { Billing } from 'src/iam/quotas/application/models/billing.model';
import {
  reportedTokens,
  TokenPricing,
} from 'src/iam/quotas/application/models/call-pricing.model';
import { AdmitPaidCallCommand } from 'src/iam/quotas/application/use-cases/admit-paid-call/admit-paid-call.command';
import { AdmitPaidCallUseCase } from 'src/iam/quotas/application/use-cases/admit-paid-call/admit-paid-call.use-case';
import { RecordPaidCallCommand } from 'src/iam/quotas/application/use-cases/record-paid-call/record-paid-call.command';
import { RecordPaidCallUseCase } from 'src/iam/quotas/application/use-cases/record-paid-call/record-paid-call.use-case';

/**
 * Whom a summary run's calls are attributed to: its user, or the
 * organization when that user was deleted.
 */
export type SummaryAttribution = UserAttribution | OrganizationAttribution;

/** A summary run's calls are billed as recordings. */
export function summaryBillingOf(
  organizationId: UUID,
  attribution: SummaryAttribution,
): Billing {
  return { organizationId, attribution, category: UsageCategory.RECORDINGS };
}

/**
 * One paid model call of a summary run: admitted, made, and recorded before
 * its reply is returned; fair-use message quotas don't apply. A reply cut
 * off at the token limit is returned, not refused, because it is already
 * billed.
 */
@Injectable()
export class RecordingModelCaller {
  constructor(
    private readonly admitPaidCall: AdmitPaidCallUseCase,
    private readonly recordPaidCall: RecordPaidCallUseCase,
    private readonly getInference: GetInferenceUseCase,
  ) {}

  async call(
    model: LanguageModel,
    billing: Billing,
    instructions: string,
    input: string,
  ): Promise<InferenceResponse> {
    const pricing = TokenPricing.of(model);
    await this.admitPaidCall.execute(
      new AdmitPaidCallCommand(billing, pricing),
    );
    const response = await this.getInference.execute(
      new GetInferenceCommand({
        model,
        instructions,
        messages: [{ role: 'user', content: [{ type: 'text', text: input }] }],
        tools: [],
        toolChoice: ModelToolChoice.AUTO,
        acceptTokenLimitCompletion: true,
      }),
    );
    await this.recordPaidCall.execute(
      new RecordPaidCallCommand({
        billing,
        pricing,
        quantities: reportedTokens(response.meta),
        missingUsage: () =>
          new RecordingSummaryGenerationFailedError(
            'paid model call reported no usage',
          ),
      }),
    );
    return response;
  }
}

/** The text of a reply, trimmed. */
export function replyTextOf(response: InferenceResponse): string {
  return response.content
    .filter((content) => content.type === 'text')
    .map((content) => content.text)
    .join('')
    .trim();
}
