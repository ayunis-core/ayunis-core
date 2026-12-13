import type { UUID } from 'crypto';

export class FindMcpIntegrationQuery {
  constructor(public readonly integrationId: UUID) {}
}
