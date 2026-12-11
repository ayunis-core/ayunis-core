import type { UUID } from 'crypto';
import type { CreditRate } from 'src/iam/credit-rates/domain/credit-rate.entity';

export interface OrgCreditRate {
  orgId: UUID;
  /** `null` when the org has no credit rate ("None"). */
  creditRate: CreditRate | null;
}
