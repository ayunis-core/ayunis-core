import type { UUID } from 'crypto';
import { randomUUID } from 'crypto';
import { isNonNegativeFinite } from 'src/common/util/number.util';
import { InvalidCreditLimitError } from './credit-limit.errors';

// The largest whole number the numeric(16,2) column stores; it rejects
// anything that rounds to 10^14 or more.
export const MAX_MONTHLY_CREDITS = 99_999_999_999_999;

export interface CreditLimitParams {
  id?: UUID;
  orgId: UUID;
  monthlyCredits: number;
  createdAt?: Date;
  updatedAt?: Date;
}

/** Checked when a limit is set, never when a stored one is loaded. */
export function assertMonthlyCredits(monthlyCredits: number): void {
  if (!isNonNegativeFinite(monthlyCredits)) {
    throw new InvalidCreditLimitError(
      'monthlyCredits must be a number greater than or equal to 0',
      { monthlyCredits },
    );
  }
}

/**
 * A monthly credit allowance for one principal. Presence of a row = a cap;
 * absence = unlimited within the org budget; `monthlyCredits === 0` freezes the
 * principal. One subclass per scope owns the corresponding target id.
 */
export abstract class CreditLimit {
  public readonly id: UUID;
  public readonly orgId: UUID;
  public readonly monthlyCredits: number;
  public readonly createdAt: Date;
  public readonly updatedAt: Date;

  constructor(params: CreditLimitParams) {
    this.id = params.id ?? randomUUID();
    this.orgId = params.orgId;
    this.monthlyCredits = params.monthlyCredits;
    this.createdAt = params.createdAt ?? new Date();
    this.updatedAt = params.updatedAt ?? new Date();
  }
}
