import type { UUID } from 'crypto';
import type { EnvironmentChanges } from 'src/domain/environments/application/ports/environments.repository.port';

/** Omitted fields stay as they are. */
export class UpdateEnvironmentCommand {
  constructor(
    public readonly environmentId: UUID,
    public readonly changes: EnvironmentChanges,
  ) {}
}
