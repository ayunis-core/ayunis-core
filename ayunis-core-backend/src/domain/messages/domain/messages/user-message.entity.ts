import { Message } from 'src/domain/messages/domain/message.entity';
import { MessageRole } from 'src/domain/messages/domain/value-objects/message-role.object';
import { TextMessageContent } from 'src/domain/messages/domain/message-contents/text-message-content.entity';
import type { ImageMessageContent } from 'src/domain/messages/domain/message-contents/image-message-content.entity';
import type { UUID } from 'crypto';

export class UserMessage extends Message<
  TextMessageContent | ImageMessageContent
> {
  constructor(params: {
    id?: UUID;
    threadId: UUID;
    createdAt?: Date;
    content: Array<TextMessageContent | ImageMessageContent>;
  }) {
    super({
      id: params.id,
      threadId: params.threadId,
      role: MessageRole.USER,
      createdAt: params.createdAt,
      content: params.content,
    });
  }

  /** It holds text the user wrote; a nudge was written by the system. */
  isEditable(): boolean {
    return (
      this.content.some(isWrittenByUser) &&
      !this.content.some(
        (content) => content instanceof TextMessageContent && content.isNudge,
      )
    );
  }

  /** A copy with `text` in place of what the user wrote; skill instructions and images stay. */
  withEditedText(text: string): UserMessage {
    const first = this.content.findIndex(isWrittenByUser);
    return new UserMessage({
      id: this.id,
      threadId: this.threadId,
      createdAt: this.createdAt,
      content: this.content.flatMap((content, index) => {
        if (index === first) return [new TextMessageContent(text)];
        return isWrittenByUser(content) ? [] : [content];
      }),
    });
  }
}

function isWrittenByUser(
  content: TextMessageContent | ImageMessageContent,
): boolean {
  return (
    content instanceof TextMessageContent &&
    !content.isSkillInstruction &&
    !content.isNudge
  );
}
