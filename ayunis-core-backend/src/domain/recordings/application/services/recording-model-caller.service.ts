import { Injectable } from '@nestjs/common';
import type { UUID } from 'crypto';
import type { InferenceResponse } from 'src/domain/models/application/models/inference-response';
import { GetInferenceCommand } from 'src/domain/models/application/use-cases/get-inference/get-inference.command';
import { GetInferenceUseCase } from 'src/domain/models/application/use-cases/get-inference/get-inference.use-case';
import type { LanguageModel } from 'src/domain/models/domain/models/language.model';
import { ModelToolChoice } from 'src/domain/models/domain/value-objects/model-tool-choice.enum';
import { RecordingSummaryGenerationFailedError } from 'src/domain/recordings/application/recordings.errors';
import { CollectUsageAsyncService } from 'src/domain/usage/application/services/collect-usage-async.service';
import { CollectUsageCommand } from 'src/domain/usage/application/use-cases/collect-usage/collect-usage.command';
import { tokenConsumptionOf } from 'src/domain/usage/application/util/token-consumption-of';
import {
  UserAttribution,
  type OrganizationAttribution,
} from 'src/domain/usage/domain/value-objects/attribution';
import { UsageCategory } from 'src/domain/usage/domain/value-objects/usage-category.enum';
import {
  InferenceAdmissionGuard,
  type InferencePrincipal,
} from 'src/iam/quotas/application/services/inference-admission-guard.service';

/**
 * Whom a summary run is billed to: its user, or the organization when that
 * user was deleted.
 */
export interface SummaryBilling {
  orgId: UUID;
  attribution: UserAttribution | OrganizationAttribution;
}

/**
 * One paid model call of a summary run, billed as the run says: admitted
 * against the org budget and, for a user, the user's credit limits (fair-use
 * message quotas don't apply) and recorded as their usage. A reply cut off at
 * the token limit is returned, not refused, because it is already billed.
 */
@Injectable()
export class RecordingModelCaller {
  constructor(
    private readonly admission: InferenceAdmissionGuard,
    private readonly getInference: GetInferenceUseCase,
    private readonly collectUsage: CollectUsageAsyncService,
  ) {}

  async call(
    model: LanguageModel,
    billed: SummaryBilling,
    instructions: string,
    input: string,
  ): Promise<InferenceResponse> {
    await this.admission.ensureModelCallAllowed(principalOf(billed), model);
    return this.getInference.execute(
      new GetInferenceCommand({
        model,
        instructions,
        messages: [{ role: 'user', content: [{ type: 'text', text: input }] }],
        tools: [],
        toolChoice: ModelToolChoice.AUTO,
        acceptTokenLimitCompletion: true,
        onUsage: (usage) => this.recordUsage(model, usage, billed),
      }),
    );
  }

  // Same contract as the skill text improver: a paid call that reports no
  // usage, or whose usage cannot be persisted, must not hand out its result,
  // or the budget its admission checked is never charged.
  private async recordUsage(
    model: LanguageModel,
    usage: InferenceResponse['meta'],
    billed: SummaryBilling,
  ): Promise<void> {
    const reported =
      usage.inputTokens !== undefined || usage.outputTokens !== undefined;
    if (!reported) {
      if (model.consumesCredits) {
        throw new RecordingSummaryGenerationFailedError(
          'paid model call reported no usage',
        );
      }
      return;
    }
    await this.collectUsage.collectCritical(
      new CollectUsageCommand({
        organizationId: billed.orgId,
        attribution: billed.attribution,
        category: UsageCategory.RECORDINGS,
        consumption: tokenConsumptionOf(
          model,
          usage.inputTokens ?? 0,
          usage.outputTokens ?? 0,
        ),
      }),
    );
  }
}

function principalOf({
  orgId,
  attribution,
}: SummaryBilling): InferencePrincipal {
  if (attribution instanceof UserAttribution && attribution.userId)
    return { orgId, userId: attribution.userId };
  return { orgId };
}

/** The text of a reply, trimmed. */
export function replyTextOf(response: InferenceResponse): string {
  return response.content
    .filter((content) => content.type === 'text')
    .map((content) => content.text)
    .join('')
    .trim();
}
