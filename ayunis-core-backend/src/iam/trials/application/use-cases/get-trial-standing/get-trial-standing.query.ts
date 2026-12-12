import type { UUID } from 'crypto';

export class GetTrialStandingQuery {
  constructor(public readonly orgId: UUID) {}
}
