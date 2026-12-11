import { randomUUID, type UUID } from 'crypto';
import { TransactionHost } from '@nestjs-cls/transactional';
import { TransactionalAdapterTypeOrm } from '@nestjs-cls/transactional-adapter-typeorm';
import { DataSource, EntitySchema } from 'typeorm';
import type { PostgresConnectionOptions } from 'typeorm/driver/postgres/PostgresConnectionOptions';
import 'src/config/env';
import { typeormConfigRaw } from 'src/config/typeorm.config';
import { MessageRecord } from 'src/domain/messages/infrastructure/persistence/local/schema/message.record';
import { ThreadCompaction } from 'src/domain/threads/domain/thread-compaction.entity';
import { LocalThreadCompactionsRepository } from './local-thread-compactions.repository';
import { ThreadCompactionMapper } from './mappers/thread-compaction.mapper';
import { ThreadCompactionRecord } from './schema/thread-compaction.record';
import { ThreadRecord } from './schema/thread.record';

// ts-jest drops the column types of the records, so the tables are declared
// explicitly. The cascades are covered against the generated migration in
// src/db/migration-tests/thread-compactions.integration.spec.ts.
const id = { type: 'varchar', primary: true } as const;
const threadSchema = new EntitySchema<ThreadRecord>({
  name: 'ThreadRecord',
  target: ThreadRecord,
  tableName: 'threads',
  columns: { id },
});
const messageSchema = new EntitySchema<MessageRecord>({
  name: 'MessageRecord',
  target: MessageRecord,
  tableName: 'messages',
  columns: {
    id,
    threadId: { type: 'varchar' },
    createdAt: { type: 'timestamp' },
  },
});
const compactionSchema = new EntitySchema<ThreadCompactionRecord>({
  name: 'ThreadCompactionRecord',
  target: ThreadCompactionRecord,
  tableName: 'thread_compactions',
  columns: {
    id,
    threadId: { name: 'thread_id', type: 'varchar' },
    summary: { type: 'text' },
    lastCompactedMessageId: {
      name: 'last_compacted_message_id',
      type: 'varchar',
    },
    createdAt: { name: 'created_at', type: 'timestamptz', createDate: true },
  },
});

describe('LocalThreadCompactionsRepository (PostgreSQL)', () => {
  const schema = `ayc1873_${randomUUID().replaceAll('-', '')}`;
  let db: DataSource;
  let repository: LocalThreadCompactionsRepository;

  beforeAll(async () => {
    db = new DataSource({
      ...(typeormConfigRaw as PostgresConnectionOptions),
      schema,
      entities: [threadSchema, messageSchema, compactionSchema],
      migrations: [],
      migrationsRun: false,
      logging: false,
      // The append statement names its tables unqualified.
      extra: { options: `-c search_path=${schema}` },
    });
    await db.initialize();
    const runner = db.createQueryRunner();
    await runner.createSchema(schema, true);
    await runner.release();
    await db.synchronize();
    const adapter = new TransactionalAdapterTypeOrm({
      dataSourceToken: DataSource,
    });
    const txHost = new TransactionHost<TransactionalAdapterTypeOrm>({
      ...adapter.optionsFactory(db),
      connectionName: undefined,
      enableTransactionProxy: false,
      defaultTxOptions: {},
      extraProviderTokens: [],
    });
    repository = new LocalThreadCompactionsRepository(
      db.getRepository(ThreadCompactionRecord),
      new ThreadCompactionMapper(),
      txHost,
    );
  }, 30_000);

  afterAll(async () => {
    if (!db?.isInitialized) return;
    const runner = db.createQueryRunner();
    await runner.dropSchema(schema, true, true);
    await runner.release();
    await db.destroy();
  }, 30_000);

  async function threadWithMessages(count: number): Promise<{
    threadId: UUID;
    messageIds: UUID[];
  }> {
    const threadId = randomUUID();
    await db.getRepository(ThreadRecord).insert({ id: threadId });
    const messageIds = Array.from({ length: count }, () => randomUUID());
    await db.getRepository(MessageRecord).insert(
      messageIds.map((messageId, index) => ({
        id: messageId,
        threadId,
        createdAt: new Date(Date.UTC(2026, 11, 1, 9, index)),
      })),
    );
    return { threadId, messageIds };
  }

  function compaction(
    threadId: UUID,
    lastCompactedMessageId: UUID,
    createdAt: Date,
  ): ThreadCompaction {
    return new ThreadCompaction({
      threadId,
      summary: `Zusammenfassung bis ${lastCompactedMessageId}`,
      lastCompactedMessageId,
      createdAt,
    });
  }

  it('loads only the newest compaction of the thread', async () => {
    const { threadId, messageIds } = await threadWithMessages(4);
    const older = compaction(threadId, messageIds[1], new Date(1_000));
    const newer = compaction(threadId, messageIds[3], new Date(2_000));
    await repository.append(newer);
    await repository.append(older);

    const latest = await repository.findLatestByThreadId(threadId);

    expect(latest).toEqual(newer);
  });

  it('refuses a cut message of another thread', async () => {
    const own = await threadWithMessages(1);
    const other = await threadWithMessages(1);

    const appended = await repository.append(
      compaction(own.threadId, other.messageIds[0], new Date()),
    );

    expect(appended).toBe(false);
    expect(await repository.findLatestByThreadId(own.threadId)).toBeNull();
  });

  it('drops the compactions that summarize an edited message and keeps the older ones', async () => {
    const { threadId, messageIds } = await threadWithMessages(6);
    const beforeEdit = compaction(threadId, messageIds[1], new Date(1_000));
    const atEdit = compaction(threadId, messageIds[2], new Date(2_000));
    const afterEdit = compaction(threadId, messageIds[4], new Date(3_000));
    for (const stored of [beforeEdit, atEdit, afterEdit]) {
      await repository.append(stored);
    }

    await repository.deleteCoveringMessage(threadId, messageIds[2]);

    expect(await repository.findLatestByThreadId(threadId)).toEqual(beforeEdit);
  });

  it('leaves the compactions of other threads alone', async () => {
    const edited = await threadWithMessages(2);
    const other = await threadWithMessages(2);
    const kept = compaction(other.threadId, other.messageIds[1], new Date());
    await repository.append(kept);

    await repository.deleteCoveringMessage(
      other.threadId,
      edited.messageIds[0],
    );

    expect(await repository.findLatestByThreadId(other.threadId)).toEqual(kept);
  });
});
