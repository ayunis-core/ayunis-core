import type { UUID } from 'crypto';

export class GetEnvironmentQuery {
  constructor(public readonly environmentId: UUID) {}
}
