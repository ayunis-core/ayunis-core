import type { UUID } from 'crypto';

/** The environment a runner credential belongs to. */
export interface RunnerCredential {
  environmentId: UUID;
  orgId: UUID;
  credentialHash: string;
}
