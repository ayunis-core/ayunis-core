import type { UUID } from 'crypto';

export class AuthorizeMcpOAuthCommand {
  constructor(public readonly integrationId: UUID) {}
}
