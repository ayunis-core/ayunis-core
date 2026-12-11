import type { UUID } from 'crypto';
import type { CreditRate } from 'src/iam/credit-rates/domain/credit-rate.entity';

export interface CreditRateChanges {
  name?: string;
  creditsPerEuro?: number;
}

export abstract class CreditRateRepository {
  abstract findAll(): Promise<CreditRate[]>;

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

  /** Returns `false` when no credit rate has the id. */
  abstract delete(id: UUID): Promise<boolean>;
}
