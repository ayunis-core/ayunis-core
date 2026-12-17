import type { CallPricing } from 'src/iam/quotas/application/models/call-pricing.model';
import type { InferencePrincipal } from 'src/iam/quotas/application/models/inference-principal.model';
import { FairUseCheckpoint } from 'src/iam/quotas/domain/fair-use-checkpoint';

export class CheckFairUseQuery {
  constructor(
    public readonly principal: InferencePrincipal,
    /**
     * The price of the work, which is free when it costs nothing. `null` for
     * paid features without a price of their own, which are always checked.
     */
    public readonly pricing: CallPricing<unknown> | null,
    public readonly checkpoint: FairUseCheckpoint = FairUseCheckpoint.START,
  ) {}
}
