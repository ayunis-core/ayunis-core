import type { UUID } from 'crypto';

export class GetOrgCreditRateQuery {
  constructor(public readonly orgId: UUID) {}
}
