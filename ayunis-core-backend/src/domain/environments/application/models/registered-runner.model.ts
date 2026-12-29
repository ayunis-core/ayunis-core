import type { UUID } from 'crypto';

export interface RegisteredRunner {
  environmentId: UUID;
  /** The plaintext credential, returned only here. */
  credential: string;
}
