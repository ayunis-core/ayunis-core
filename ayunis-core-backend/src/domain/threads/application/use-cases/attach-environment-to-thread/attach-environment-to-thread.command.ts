import type { UUID } from 'crypto';

export class AttachEnvironmentToThreadCommand {
  constructor(
    public readonly threadId: UUID,
    public readonly environmentId: UUID,
  ) {}
}
