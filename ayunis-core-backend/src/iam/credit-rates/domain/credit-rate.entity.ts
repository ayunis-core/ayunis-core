import type { UUID } from 'crypto';
import { randomUUID } from 'crypto';

export const CREDIT_RATE_NAME_MAX_LENGTH = 100;

// The largest whole number the numeric(16,2) column stores; it rejects
// anything that rounds to 10^14 or more.
export const MAX_CREDITS_PER_EURO = 99_999_999_999_999;

export const CREDITS_PER_EURO_DECIMAL_PLACES = 2;

export interface CreditRateParams {
  id?: UUID;
  name: string;
  creditsPerEuro: number;
  isDefault?: boolean;
  createdAt?: Date;
  updatedAt?: Date;
}

/**
 * A named credits-per-euro value that super admins manage centrally. The
 * database guarantees unique names, a value above 0 and at most one default,
 * which new orgs get when they are created.
 */
export class CreditRate {
  public readonly id: UUID;
  public readonly name: string;
  public readonly creditsPerEuro: number;
  public readonly isDefault: boolean;
  public readonly createdAt: Date;
  public readonly updatedAt: Date;

  constructor(params: CreditRateParams) {
    this.id = params.id ?? randomUUID();
    this.name = params.name;
    this.creditsPerEuro = params.creditsPerEuro;
    this.isDefault = params.isDefault ?? false;
    this.createdAt = params.createdAt ?? new Date();
    this.updatedAt = params.updatedAt ?? new Date();
  }
}
