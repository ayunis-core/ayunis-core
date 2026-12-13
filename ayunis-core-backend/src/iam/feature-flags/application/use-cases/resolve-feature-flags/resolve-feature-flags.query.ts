import type { UUID } from 'crypto';

export class ResolveFeatureFlagsQuery {
  /** Defaults to the org of the request or job context. */
  constructor(readonly orgId?: UUID) {}
}
