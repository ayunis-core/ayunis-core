import type { UUID } from 'crypto';
import type { CreditRateOverview } from 'src/iam/credit-rates/application/models/credit-rate-overview.model';
import type { CreditRate } from 'src/iam/credit-rates/domain/credit-rate.entity';

export interface CreditRateChanges {
  name?: string;
  creditsPerEuro?: number;
  isDefault?: boolean;
}

export type CreditRateDeletion = 'deleted' | 'not-found' | 'assigned';

export abstract class CreditRateRepository {
  /** Ordered by name, each with the number of orgs that have it. */
  abstract findAll(): Promise<CreditRateOverview[]>;

  /** With the number of orgs that have it; `null` when no credit rate has the id. */
  abstract findById(id: UUID): Promise<CreditRateOverview | null>;

  /**
   * A default credit rate takes the mark from the previous default in the
   * same transaction.
   *
   * @throws DuplicateCreditRateNameError when the name is taken.
   * @throws CreditRateDefaultConflictError when another default was set
   * concurrently.
   */
  abstract create(creditRate: CreditRate): Promise<CreditRate>;

  /**
   * Writes only the given fields. `isDefault: true` takes the mark from the
   * previous default in the same transaction; `false` leaves no default when
   * the credit rate was the default.
   *
   * @throws CreditRateNotFoundError when no credit rate has the id.
   * @throws DuplicateCreditRateNameError when the new name is taken.
   * @throws CreditRateDefaultConflictError when another default was set
   * concurrently.
   */
  abstract update(id: UUID, changes: CreditRateChanges): Promise<CreditRate>;

  /** Deletes nothing and returns `'assigned'` while an org has the credit rate. */
  abstract delete(id: UUID): Promise<CreditRateDeletion>;
}
