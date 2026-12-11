import type { UUID } from 'crypto';
import type { CreditRateOverview } from 'src/iam/credit-rates/application/models/credit-rate-overview';
import type { CreditRate } from 'src/iam/credit-rates/domain/credit-rate.entity';

export interface CreditRateChanges {
  name?: string;
  creditsPerEuro?: number;
}

export type CreditRateDeletion = 'deleted' | 'not-found' | 'assigned';

export abstract class CreditRateRepository {
  /** Ordered by name, each with the number of orgs that have it. */
  abstract findAll(): Promise<CreditRateOverview[]>;

  /** @throws DuplicateCreditRateNameError when the name is taken. */
  abstract create(creditRate: CreditRate): Promise<CreditRate>;

  /**
   * Writes only the given fields. Returns `null` when no credit rate has the
   * id.
   *
   * @throws DuplicateCreditRateNameError when the new name is taken.
   */
  abstract update(
    id: UUID,
    changes: CreditRateChanges,
  ): Promise<CreditRate | null>;

  /** Deletes nothing and returns `'assigned'` while an org has the credit rate. */
  abstract delete(id: UUID): Promise<CreditRateDeletion>;
}
