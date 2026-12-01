import { Injectable } from '@nestjs/common';
import { ThreadCompaction } from 'src/domain/threads/domain/thread-compaction.entity';
import { ThreadCompactionRecord } from 'src/domain/threads/infrastructure/persistence/local/schema/thread-compaction.record';

@Injectable()
export class ThreadCompactionMapper {
  toDomain(record: ThreadCompactionRecord): ThreadCompaction {
    return new ThreadCompaction({
      id: record.id,
      threadId: record.threadId,
      summary: record.summary,
      lastCompactedMessageId: record.lastCompactedMessageId,
      createdAt: record.createdAt,
    });
  }
}
