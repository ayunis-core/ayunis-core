import { Injectable } from '@nestjs/common';
import type { UUID } from 'crypto';
import type { ModelMode } from 'src/domain/models/domain/value-objects/model-mode.enum';
import type { RunUsageExecutionPath } from 'src/domain/usage/application/events/run-usage-collection.event';
import { CollectCriticalUsageCommand } from 'src/domain/usage/application/use-cases/collect-critical-usage/collect-critical-usage.command';
import { CollectCriticalUsageUseCase } from 'src/domain/usage/application/use-cases/collect-critical-usage/collect-critical-usage.use-case';
import {
  ApiKeyAttribution,
  UserAttribution,
} from 'src/domain/usage/domain/value-objects/attribution';
import type { Billing } from 'src/iam/quotas/application/models/billing.model';
import type { CallPricing } from 'src/iam/quotas/application/models/call-pricing.model';
import type { InferencePrincipal } from 'src/iam/quotas/application/models/inference-principal.model';
import { InferenceAdmissionGuard } from './inference-admission-guard.service';

export interface RecordOptions {
  /** The error a paid call that reported no usage fails with. */
  missingUsage: () => Error;
  requestId?: UUID;
  /** `null` when the user picked the model; omitted when no chat model was selected. */
  mode?: ModelMode | null;
  executionPath?: RunUsageExecutionPath;
}

export interface CallOptions<Result> {
  /** The error a paid call whose `result` reported no usage fails with. */
  missingUsage: (result: Result) => Error;
}

/**
 * The billing rule of every paid provider call: admitted against the org
 * budget and the attributed user's, team's or API key's credit limits,
 * then recorded before its result is handed out. A paid call that reports
 * no usage, or whose usage cannot be persisted, fails, or the budget its
 * admission checked is never charged. A free call is never refused and
 * needs to report no usage.
 */
@Injectable()
export class PaidCallBilling {
  constructor(
    private readonly admission: InferenceAdmissionGuard,
    private readonly collectCriticalUsage: CollectCriticalUsageUseCase,
  ) {}

  async admit(billing: Billing, pricing: CallPricing<unknown>): Promise<void> {
    if (!pricing.isPaid) return;
    await this.admission.ensureCreditsAvailable(principalOf(billing));
  }

  /** `quantities` is `null` when the call reported no usage. */
  async record<Quantities>(
    billing: Billing,
    pricing: CallPricing<Quantities>,
    quantities: Quantities | null,
    options: RecordOptions,
  ): Promise<void> {
    if (quantities === null) {
      if (pricing.isPaid) throw options.missingUsage();
      return;
    }
    await this.collectCriticalUsage.execute(
      new CollectCriticalUsageCommand({
        organizationId: billing.organizationId,
        attribution: billing.attribution,
        category: billing.category,
        consumption: pricing.consumptionOf(quantities),
        requestId: options.requestId,
        mode: options.mode,
        executionPath: options.executionPath,
      }),
    );
  }

  /** One call: admitted, made, and recorded before its result is returned. */
  async call<Result, Quantities>(
    billing: Billing,
    pricing: CallPricing<Quantities>,
    run: () => Promise<Result>,
    usageOf: (result: Result) => Quantities | null,
    options: CallOptions<Result>,
  ): Promise<Result> {
    await this.admit(billing, pricing);
    const result = await run();
    await this.record(billing, pricing, usageOf(result), {
      missingUsage: () => options.missingUsage(result),
    });
    return result;
  }
}

function principalOf({
  organizationId: orgId,
  attribution,
}: Billing): InferencePrincipal {
  if (attribution instanceof UserAttribution && attribution.userId)
    return { orgId, userId: attribution.userId };
  if (attribution instanceof ApiKeyAttribution && attribution.apiKeyId)
    return { orgId, apiKeyId: attribution.apiKeyId };
  return { orgId };
}
