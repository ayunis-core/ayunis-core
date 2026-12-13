import type { Billing } from 'src/iam/quotas/application/models/billing.model';
import type { CallPricing } from 'src/iam/quotas/application/models/call-pricing.model';

export class AdmitPaidCallCommand {
  constructor(
    public readonly billing: Billing,
    public readonly pricing: CallPricing<unknown>,
  ) {}
}
