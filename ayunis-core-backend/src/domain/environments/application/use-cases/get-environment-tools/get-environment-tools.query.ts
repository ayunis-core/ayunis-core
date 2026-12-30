import type { UUID } from 'crypto';

export class GetEnvironmentToolsQuery {
  constructor(readonly environmentId: UUID) {}
}
