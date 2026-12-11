import { Injectable } from '@nestjs/common';
import type { UUID } from 'crypto';
import type { InferenceResponse } from 'src/domain/models/application/models/inference-response';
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
import type { Billing } from 'src/iam/quotas/application/models/billing';
import {
  reportedTokens,
  TokenPricing,
} from 'src/iam/quotas/application/models/call-pricing';
import { PaidCallBilling } from 'src/iam/quotas/application/services/paid-call-billing.service';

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
 * One paid model call of a summary run (see `PaidCallBilling`); fair-use
 * message quotas don't apply. A reply cut off at the token limit is
 * returned, not refused, because it is already billed.
 */
@Injectable()
export class RecordingModelCaller {
  constructor(
    private readonly paidCalls: PaidCallBilling,
    private readonly getInference: GetInferenceUseCase,
  ) {}

  async call(
    model: LanguageModel,
    billing: Billing,
    instructions: string,
    input: string,
  ): Promise<InferenceResponse> {
    return this.paidCalls.call(
      billing,
      TokenPricing.of(model),
      () =>
        this.getInference.execute(
          new GetInferenceCommand({
            model,
            instructions,
            messages: [
              { role: 'user', content: [{ type: 'text', text: input }] },
            ],
            tools: [],
            toolChoice: ModelToolChoice.AUTO,
            acceptTokenLimitCompletion: true,
          }),
        ),
      (response) => reportedTokens(response.meta),
      {
        missingUsage: () =>
          new RecordingSummaryGenerationFailedError(
            'paid model call reported no usage',
          ),
      },
    );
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
