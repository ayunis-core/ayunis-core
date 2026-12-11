import type { UUID } from 'crypto';

export class DeleteCreditRateCommand {
  constructor(public readonly creditRateId: UUID) {}
}
