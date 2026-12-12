import type { UUID } from 'crypto';

export class SetOrgCreditRateCommand {
  constructor(
    public readonly orgId: UUID,
    /** `null` removes the org's credit rate ("None"). */
    public readonly creditRateId: UUID | null,
  ) {}
}
