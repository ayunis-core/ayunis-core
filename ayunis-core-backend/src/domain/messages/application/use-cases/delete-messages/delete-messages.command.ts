import type { UUID } from 'crypto';

export class DeleteMessagesCommand {
  constructor(
    public readonly threadId: UUID,
    public readonly messageIds: UUID[],
  ) {}
}
