import type { MessageRole } from './value-objects/message-role.object';
import type { MessageContent } from './message-content.entity';
import type { UUID } from 'crypto';
import { randomUUID } from 'node:crypto';
import type { MessagePart } from 'src/common/token-counter/application/util/context-budget.helper';
import { ImageMessageContent } from 'src/domain/messages/domain/message-contents/image-message-content.entity';
import { extractTextFromContent } from 'src/domain/messages/domain/message-content-text';

export abstract class Message<T extends MessageContent = MessageContent> {
  id: UUID;
  threadId: UUID;
  role: MessageRole;
  content: T[];
  createdAt: Date;

  constructor(params: {
    id?: UUID;
    threadId: UUID;
    role: MessageRole;
    content: T[];
    createdAt?: Date;
  }) {
    this.id = params.id ?? randomUUID();
    this.threadId = params.threadId;
    this.role = params.role;
    this.content = params.content;
    this.createdAt = params.createdAt ?? new Date();
  }

  /**
   * The message as the inference mapper sends it: every image travels with its
   * reference label, so budgets and warnings price the same request.
   */
  toBudgetParts(): MessagePart[] {
    return this.content.flatMap((content): MessagePart[] =>
      content instanceof ImageMessageContent
        ? [
            { kind: 'text', text: content.getReferenceLabel(this.id) },
            { kind: 'image' },
          ]
        : [{ kind: 'text', text: extractTextFromContent(content) }],
    );
  }
}
