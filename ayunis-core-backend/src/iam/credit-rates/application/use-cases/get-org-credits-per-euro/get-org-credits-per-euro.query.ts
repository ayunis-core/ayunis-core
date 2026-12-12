import type { UUID } from 'crypto';

export class GetOrgCreditsPerEuroQuery {
  constructor(public readonly orgId: UUID) {}
}
