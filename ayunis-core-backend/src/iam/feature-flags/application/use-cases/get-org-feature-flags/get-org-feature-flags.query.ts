import type { UUID } from 'crypto';

export class GetOrgFeatureFlagsQuery {
  constructor(readonly orgId: UUID) {}
}
