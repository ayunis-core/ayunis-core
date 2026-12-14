import type { UUID } from 'crypto';
import type { Paginated } from 'src/common/pagination';
import type { PaginatedQueryParams } from 'src/common/pagination/paginated.query';
import type { CreditRateOrg } from 'src/iam/credit-rates/application/models/credit-rate-org.model';
import type { OrgCreditRate } from 'src/iam/credit-rates/application/models/org-credit-rate.model';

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

  /**
   * Gives the org the current default credit rate. Returns its id, or `null`
   * when there is no default, also when the default is deleted concurrently.
   */
  abstract assignDefault(orgId: UUID): Promise<UUID | null>;

  /** Returns `false` when no org has the id. */
  abstract unassign(orgId: UUID): Promise<boolean>;

  /**
   * The orgs that have the credit rate, ordered by name. Returns `null` when
   * no credit rate has the id.
   */
  abstract findOrgsByCreditRateId(
    creditRateId: UUID,
    pagination: PaginatedQueryParams,
  ): Promise<Paginated<CreditRateOrg> | null>;

  abstract countOrgsByCreditRateId(creditRateId: UUID): Promise<number>;
}
