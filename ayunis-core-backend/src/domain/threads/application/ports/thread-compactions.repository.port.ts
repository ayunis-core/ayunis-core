import type { UUID } from 'crypto';
import type { ThreadCompaction } from 'src/domain/threads/domain/thread-compaction.entity';

export abstract class ThreadCompactionsRepository {
  /**
   * Stores the compaction as the thread's newest one. Returns false and
   * stores nothing when its cut message is not a message of its thread.
   */
  abstract append(compaction: ThreadCompaction): Promise<boolean>;
  abstract findLatestByThreadId(
    threadId: UUID,
  ): Promise<ThreadCompaction | null>;
  /**
   * Deletes the compactions whose cut is the message or a later one, so no
   * stored summary holds the message's old content.
   */
  abstract deleteCoveringMessage(
    threadId: UUID,
    messageId: UUID,
  ): Promise<void>;
}
