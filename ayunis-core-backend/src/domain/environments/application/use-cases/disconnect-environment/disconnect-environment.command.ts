import type { UUID } from 'crypto';

export class DisconnectEnvironmentCommand {
  constructor(readonly environmentId: UUID) {}
}
