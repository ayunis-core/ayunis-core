import type { TransactionalAdapterTypeOrm } from '@nestjs-cls/transactional-adapter-typeorm';
import { TransactionHost } from '@nestjs-cls/transactional';
import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import type { UUID } from 'crypto';
import type { EntityManager, Repository } from 'typeorm';
import { ThreadCompactionsRepository } from 'src/domain/threads/application/ports/thread-compactions.repository.port';
import type { ThreadCompaction } from 'src/domain/threads/domain/thread-compaction.entity';
import { ThreadCompactionMapper } from './mappers/thread-compaction.mapper';
import { ThreadCompactionRecord } from './schema/thread-compaction.record';

// One statement, so the cut message cannot be checked against one thread and
// stored for another.
const APPEND_COMPACTION_SQL = `
  INSERT INTO "thread_compactions"
    ("id", "thread_id", "summary", "last_compacted_message_id", "created_at")
  SELECT $1::varchar, $2::varchar, $3::text, $4::varchar, $5::timestamptz
  WHERE EXISTS (
    SELECT 1 FROM "messages" WHERE "id" = $4 AND "threadId" = $2
  )
  RETURNING "id"
`;

// The edited message is matched within the thread, so a message of another
// thread drops nothing.
const DELETE_COVERING_SQL = `
  DELETE FROM "thread_compactions" AS "compaction"
  USING "messages" AS "cut", "messages" AS "edited"
  WHERE "compaction"."thread_id" = $1
    AND "cut"."id" = "compaction"."last_compacted_message_id"
    AND "edited"."id" = $2
    AND "edited"."threadId" = $1
    AND "cut"."createdAt" >= "edited"."createdAt"
`;

@Injectable()
export class LocalThreadCompactionsRepository extends ThreadCompactionsRepository {
  constructor(
    @InjectRepository(ThreadCompactionRecord)
    private readonly defaultRepo: Repository<ThreadCompactionRecord>,
    private readonly mapper: ThreadCompactionMapper,
    private readonly txHost: TransactionHost<TransactionalAdapterTypeOrm>,
  ) {
    super();
  }

  private get repository(): Repository<ThreadCompactionRecord> {
    const manager = this.txHost.tx as EntityManager | undefined;
    return manager?.getRepository(ThreadCompactionRecord) ?? this.defaultRepo;
  }

  async append(compaction: ThreadCompaction): Promise<boolean> {
    const rows: unknown[] = await this.repository.query(APPEND_COMPACTION_SQL, [
      compaction.id,
      compaction.threadId,
      compaction.summary,
      compaction.lastCompactedMessageId,
      compaction.createdAt,
    ]);
    return rows.length > 0;
  }

  async findLatestByThreadId(threadId: UUID): Promise<ThreadCompaction | null> {
    const record = await this.repository.findOne({
      where: { threadId },
      order: { createdAt: 'DESC' },
    });
    return record ? this.mapper.toDomain(record) : null;
  }

  async deleteCoveringMessage(threadId: UUID, messageId: UUID): Promise<void> {
    await this.repository.query(DELETE_COVERING_SQL, [threadId, messageId]);
  }
}
