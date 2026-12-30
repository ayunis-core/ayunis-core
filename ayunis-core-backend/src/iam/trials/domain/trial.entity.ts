import type { UUID } from 'crypto';
import { randomUUID } from 'crypto';

export interface TrialParams {
  id?: UUID;
  createdAt?: Date;
  updatedAt?: Date;
  orgId: UUID;
  creditAllowance: number;
  countingSince?: Date;
}

/**
 * A one-time credit allowance. Usage counts against it from `countingSince`;
 * how much is used is derived from the usage ledger, never stored.
 */
export class Trial {
  id: UUID;
  createdAt: Date;
  updatedAt: Date;
  orgId: UUID;
  creditAllowance: number;
  countingSince: Date;

  constructor(params: TrialParams) {
    this.id = params.id ?? randomUUID();
    this.createdAt = params.createdAt ?? new Date();
    this.updatedAt = params.updatedAt ?? new Date();
    this.orgId = params.orgId;
    this.creditAllowance = params.creditAllowance;
    this.countingSince = params.countingSince ?? this.createdAt;
  }

  /**
   * When usage counts against the allowance: until the first subscription
   * started, or until now while there is none. `null` if that subscription
   * started before counting did.
   */
  countingPeriod(endedAt: Date | null): { from: Date; until?: Date } | null {
    if (endedAt && endedAt <= this.countingSince) return null;
    return { from: this.countingSince, until: endedAt ?? undefined };
  }
}
