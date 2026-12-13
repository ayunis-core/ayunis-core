import type { UUID } from 'crypto';

export class UpdateTrialCommand {
  public readonly orgId: UUID;
  public readonly creditAllowance?: number;
  /** Restarts the count at zero; the usage ledger is untouched. */
  public readonly resetUsage: boolean;

  constructor(params: {
    orgId: UUID;
    creditAllowance?: number;
    resetUsage?: boolean;
  }) {
    this.orgId = params.orgId;
    this.creditAllowance = params.creditAllowance;
    this.resetUsage = params.resetUsage ?? false;
  }
}
