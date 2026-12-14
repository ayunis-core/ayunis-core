import type { UUID } from 'crypto';

export class DisconnectMcpOAuthCommand {
  constructor(public readonly integrationId: UUID) {}
}
