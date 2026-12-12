import type { UUID } from 'crypto';

export class AssignDefaultCreditRateCommand {
  constructor(public readonly orgId: UUID) {}
}
