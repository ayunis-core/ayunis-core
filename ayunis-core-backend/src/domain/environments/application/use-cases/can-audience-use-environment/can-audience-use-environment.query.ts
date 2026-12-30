import type { UUID } from 'crypto';

/** The users of the caller's organization a resource is meant for. */
export type EnvironmentAudience =
  | { type: 'org' }
  | { type: 'team'; teamId: UUID }
  /** The signed-in user. */
  | { type: 'user' };

export class CanAudienceUseEnvironmentQuery {
  constructor(
    readonly environmentId: UUID,
    readonly audience: EnvironmentAudience,
  ) {}
}
