import type { UUID } from 'crypto';
import type { Message } from 'src/domain/messages/domain/message.entity';

export const MESSAGES_REPOSITORY = 'MESSAGES_REPOSITORY';

export abstract class MessagesRepository {
  abstract create(message: Message): Promise<Message>;
  abstract findById(id: UUID): Promise<Message | null>;
  abstract findManyByThreadId(threadId: UUID): Promise<Message[]>;
  abstract delete(id: UUID): Promise<void>;
  abstract deleteManyInThread(threadId: UUID, ids: UUID[]): Promise<void>;
  abstract updateContent(message: Message): Promise<void>;
}
