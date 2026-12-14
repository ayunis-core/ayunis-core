import type { UUID } from 'crypto';

export class GetCreditRateQuery {
  constructor(public readonly creditRateId: UUID) {}
}
