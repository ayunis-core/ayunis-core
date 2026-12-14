import type { UUID } from 'crypto';
import type { ModelMode } from 'src/domain/models/domain/value-objects/model-mode.enum';
import type { RunUsageExecutionPath } from 'src/domain/usage/application/events/run-usage-collection.event';
import type { Billing } from 'src/iam/quotas/application/models/billing.model';
import type { CallPricing } from 'src/iam/quotas/application/models/call-pricing.model';

export class RecordPaidCallCommand<Quantities> {
  public readonly billing: Billing;
  public readonly pricing: CallPricing<Quantities>;
  /** `null` when the call reported no usage. */
  public readonly quantities: Quantities | null;
  /** The error a paid call that reported no usage fails with. */
  public readonly missingUsage: () => Error;
  public readonly requestId?: UUID;
  /** `null` when the user picked the model; omitted when no chat model was selected. */
  public readonly mode?: ModelMode | null;
  public readonly executionPath?: RunUsageExecutionPath;

  constructor(params: {
    billing: Billing;
    pricing: CallPricing<Quantities>;
    quantities: Quantities | null;
    missingUsage: () => Error;
    requestId?: UUID;
    mode?: ModelMode | null;
    executionPath?: RunUsageExecutionPath;
  }) {
    this.billing = params.billing;
    this.pricing = params.pricing;
    this.quantities = params.quantities;
    this.missingUsage = params.missingUsage;
    this.requestId = params.requestId;
    this.mode = params.mode;
    this.executionPath = params.executionPath;
  }
}
