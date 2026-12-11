import type { UUID } from 'crypto';

export class InvalidateHistoryFromMessageCommand {
  constructor(
    public readonly threadId: UUID,
    public readonly messageId: UUID,
  ) {}
}
