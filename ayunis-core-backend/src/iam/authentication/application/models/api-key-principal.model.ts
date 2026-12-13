import type { UUID } from 'crypto';

// Internal shape only — intentionally not exported as a domain type so it
// doesn't re-introduce ActivePrincipal-style abstractions.
export interface ApiKeyPrincipal {
  apiKeyId: UUID;
  orgId: UUID;
}
