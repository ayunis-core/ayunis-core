import type { UUID } from 'crypto';

export class GetEnvironmentAvailabilityQuery {
  constructor(readonly environmentId: UUID) {}
}
