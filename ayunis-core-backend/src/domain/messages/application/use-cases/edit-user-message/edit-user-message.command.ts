import type { UUID } from 'crypto';

/** The chat the message belongs to, already found for its owner. */
export interface EditedMessageChat {
  readonly id: UUID;
  readonly isAnonymous: boolean;
  /** The catalog model the chat runs on. */
  readonly modelId?: UUID;
}

export class EditUserMessageCommand {
  constructor(
    public readonly chat: EditedMessageChat,
    public readonly messageId: UUID,
    public readonly text: string,
  ) {}
}
