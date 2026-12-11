import type { UUID } from 'crypto';
import type { OrgCreditRate } from 'src/iam/credit-rates/application/models/org-credit-rate';

export abstract class OrgCreditRateRepository {
  /** Returns `null` when no org has the id. */
  abstract findByOrgId(orgId: UUID): Promise<OrgCreditRate | null>;

  /** Returns `null` when the org has no credit rate. */
  abstract findCreditsPerEuroByOrgId(orgId: UUID): Promise<number | null>;

  /**
   * Gives the org the credit rate, replacing the one it has.
   *
   * @throws CreditRateOrgNotFoundError when no org has the id.
   * @throws CreditRateNotFoundError when no credit rate has the id.
   */
  abstract assign(orgId: UUID, creditRateId: UUID): Promise<void>;

  /** Returns `false` when no org has the id. */
  abstract unassign(orgId: UUID): Promise<boolean>;

  abstract countOrgsByCreditRateId(creditRateId: UUID): Promise<number>;
}
