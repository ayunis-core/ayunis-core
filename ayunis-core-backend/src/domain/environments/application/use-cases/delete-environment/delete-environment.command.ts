import type { UUID } from 'crypto';

export class DeleteEnvironmentCommand {
  constructor(public readonly environmentId: UUID) {}
}
