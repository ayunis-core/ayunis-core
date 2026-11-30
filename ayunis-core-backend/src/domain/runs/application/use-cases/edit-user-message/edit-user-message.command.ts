import type { UUID } from 'crypto';

export class EditUserMessageCommand {
  constructor(
    public readonly threadId: UUID,
    public readonly messageId: UUID,
    public readonly text: string,
  ) {}
}
