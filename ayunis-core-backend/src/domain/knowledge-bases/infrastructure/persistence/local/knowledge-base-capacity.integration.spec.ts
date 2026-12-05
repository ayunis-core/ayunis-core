import { AddSyncedDocumentsToKnowledgeBaseUseCase } from 'src/domain/knowledge-bases/application/use-cases/add-synced-documents-to-knowledge-base/add-synced-documents-to-knowledge-base.use-case';
import { AddSyncedDocumentsToKnowledgeBaseCommand } from 'src/domain/knowledge-bases/application/use-cases/add-synced-documents-to-knowledge-base/add-synced-documents-to-knowledge-base.command';
import { PersonalKnowledgeBase } from 'src/domain/knowledge-bases/domain/personal-knowledge-base.entity';
import { AsyncLocalStorage } from 'node:async_hooks';
import { randomUUID, type UUID } from 'node:crypto';
import { DataSource, type EntityManager, EntitySchema } from 'typeorm';
import type { PostgresConnectionOptions } from 'typeorm/driver/postgres/PostgresConnectionOptions';
import 'src/config/env';
import { typeormConfigRaw } from 'src/config/typeorm.config';
import { SourceRecord } from 'src/domain/sources/infrastructure/persistence/local/schema/source.record';
import { FileSource } from 'src/domain/sources/domain/sources/text-source.entity';
import { FileType, TextType } from 'src/domain/sources/domain/source-type.enum';
import { KnowledgeBaseSourceLimitExceededError } from 'src/domain/knowledge-bases/application/knowledge-bases.errors';
import { KnowledgeBaseRecord } from './schema/knowledge-base.record';
import { LocalKnowledgeBaseRepository } from './local-knowledge-base.repository';

const knowledgeBaseSchema = new EntitySchema<KnowledgeBaseRecord>({
  name: 'KnowledgeBaseRecord',
  target: KnowledgeBaseRecord,
  tableName: 'knowledge_bases',
  columns: { id: { type: 'uuid', primary: true } },
});
const sourceSchema = new EntitySchema<SourceRecord>({
  name: 'SourceRecord',
  target: SourceRecord,
  tableName: 'sources',
  columns: {
    id: { type: 'uuid', primary: true },
    knowledgeBaseId: { type: 'uuid', nullable: true },
  },
  relations: {
    knowledgeBase: {
      type: 'many-to-one',
      target: 'KnowledgeBaseRecord',
      joinColumn: { name: 'knowledgeBaseId' },
    },
  },
});

describe('Knowledge-base capacity across source writers', () => {
  let db: DataSource;
  let schema: string;
  let repository: LocalKnowledgeBaseRepository;
  const transactions = new AsyncLocalStorage<EntityManager>();
  beforeAll(async () => {
    schema = `source_capacity_${randomUUID().replaceAll('-', '')}`;
    db = new DataSource({
      ...(typeormConfigRaw as PostgresConnectionOptions),
      schema,
      entities: [knowledgeBaseSchema, sourceSchema],
      migrations: [],
      migrationsRun: false,
      logging: false,
    });
    await db.initialize();
    const runner = db.createQueryRunner();
    await runner.createSchema(schema, true);
    await runner.release();
    await db.synchronize();
    const txHost = {
      get tx() {
        return transactions.getStore() ?? db.manager;
      },
      withTransaction: (operation: () => Promise<unknown>) =>
        db.transaction((manager) => transactions.run(manager, operation)),
    };
    repository = new LocalKnowledgeBaseRepository(
      db.getRepository(KnowledgeBaseRecord),
      db.getRepository(SourceRecord),
      {} as never,
      {
        toDomain: (record: KnowledgeBaseRecord) =>
          new PersonalKnowledgeBase({
            id: record.id,
            name: 'Statutes',
            orgId: randomUUID(),
            userId: randomUUID(),
          }),
      } as never,
      {} as never,
      txHost as never,
    );
  }, 30_000);
  afterAll(async () => {
    if (!db?.isInitialized) return;
    const runner = db.createQueryRunner();
    await runner.dropSchema(schema, true, true);
    await runner.release();
    await db.destroy();
  });

  // Waits for the competing writer to reach its database lock, not a timer guess.
  async function competingWriterIsWaiting(): Promise<boolean> {
    for (let attempt = 0; attempt < 100; attempt++) {
      const rows = await db.query<Array<{ waiting: boolean }>>(
        "SELECT EXISTS (SELECT 1 FROM pg_stat_activity WHERE datname = current_database() AND wait_event_type = 'Lock' AND query LIKE $1) AS waiting",
        [`%${schema}%`],
      );
      if (rows[0].waiting) return true;
      await new Promise((resolve) => setTimeout(resolve, 10));
    }
    return false;
  }

  // The collection lock every source writer holds while it counts the free slots.
  async function lockCollection(
    manager: EntityManager,
    knowledgeBaseId: UUID,
  ): Promise<void> {
    await manager.getRepository(KnowledgeBaseRecord).findOne({
      where: { id: knowledgeBaseId },
      lock: { mode: 'pessimistic_write' },
    });
  }

  it('rejects an upload admission racing the last slot taken by another writer', async () => {
    const knowledgeBaseId = randomUUID();
    const uploadId = randomUUID();
    const rootId = randomUUID();
    await db.getRepository(KnowledgeBaseRecord).insert({ id: knowledgeBaseId });
    await db.getRepository(SourceRecord).insert([
      { id: rootId, knowledgeBaseId },
      ...Array.from({ length: 498 }, () => ({
        id: randomUUID(),
        knowledgeBaseId,
      })),
      { id: uploadId },
    ]);
    const pdf = new FileSource({
      name: 'Statute',
      type: TextType.FILE,
      fileType: FileType.PDF,
      knowledgeBaseId,
    });
    let unlock!: () => void;
    let locked!: () => void;
    const release = new Promise<void>((resolve) => {
      unlock = resolve;
    });
    const acquired = new Promise<void>((resolve) => {
      locked = resolve;
    });
    const registration = db.transaction(async (manager) => {
      await lockCollection(manager, knowledgeBaseId);
      locked();
      await release;
      await manager
        .getRepository(SourceRecord)
        .insert({ id: pdf.id, knowledgeBaseId });
    });
    await acquired;
    const admission = repository
      .assignSourceToKnowledgeBase(uploadId, knowledgeBaseId)
      .then(
        () => undefined,
        (error: unknown) => error,
      );
    try {
      expect(await competingWriterIsWaiting()).toBe(true);
    } finally {
      unlock();
    }
    await registration;
    expect(await admission).toBeInstanceOf(
      KnowledgeBaseSourceLimitExceededError,
    );
    expect(
      await db.getRepository(SourceRecord).countBy({ knowledgeBaseId }),
    ).toBe(500);
    expect(
      (await db.getRepository(SourceRecord).findOneByOrFail({ id: uploadId }))
        .knowledgeBaseId,
    ).toBeNull();
  });
  it('gives synced files only the room left once a racing writer has taken its slot', async () => {
    const knowledgeBaseId = randomUUID();
    const rootId = randomUUID();
    await db.getRepository(KnowledgeBaseRecord).insert({ id: knowledgeBaseId });
    await db.getRepository(SourceRecord).insert([
      { id: rootId, knowledgeBaseId },
      ...Array.from({ length: 489 }, () => ({
        id: randomUUID(),
        knowledgeBaseId,
      })),
    ]);
    const pdf = new FileSource({
      name: 'Statute',
      type: TextType.FILE,
      fileType: FileType.PDF,
      knowledgeBaseId,
    });
    let unlock!: () => void;
    let locked!: () => void;
    const release = new Promise<void>((resolve) => {
      unlock = resolve;
    });
    const acquired = new Promise<void>((resolve) => {
      locked = resolve;
    });
    const registration = db.transaction(async (manager) => {
      await lockCollection(manager, knowledgeBaseId);
      locked();
      await release;
      await manager
        .getRepository(SourceRecord)
        .insert({ id: pdf.id, knowledgeBaseId });
    });
    await acquired;
    const createSources = {
      execute: async ({ files }: { files: unknown[] }) => {
        const ids = files.map(() => randomUUID());
        await transactions
          .getStore()!
          .getRepository(SourceRecord)
          .insert(ids.map((id) => ({ id, knowledgeBaseId })));
        return ids.map((id) => ({ id }));
      },
    };
    const txHost = {
      withTransaction: (operation: () => Promise<unknown>) =>
        db.transaction((manager) => transactions.run(manager, operation)),
    };
    const synced = new AddSyncedDocumentsToKnowledgeBaseUseCase(
      repository,
      createSources as never,
      txHost as never,
    ).execute(
      new AddSyncedDocumentsToKnowledgeBaseCommand(
        knowledgeBaseId,
        Array.from({ length: 20 }, (_, index) => ({
          name: `Plan ${index}.pdf`,
          fileName: null,
          url: null,
        })),
        randomUUID(),
      ),
    );
    try {
      expect(await competingWriterIsWaiting()).toBe(true);
    } finally {
      unlock();
    }
    await registration;

    expect(await synced).toHaveLength(9);
    expect(
      await db.getRepository(SourceRecord).countBy({ knowledgeBaseId }),
    ).toBe(500);
  });
  it('allows an unchanged assignment when the collection is already full', async () => {
    const knowledgeBaseId = randomUUID();
    const id = randomUUID();
    await db.getRepository(KnowledgeBaseRecord).insert({ id: knowledgeBaseId });
    await db.getRepository(SourceRecord).insert([
      { id, knowledgeBaseId },
      ...Array.from({ length: 499 }, () => ({
        id: randomUUID(),
        knowledgeBaseId,
      })),
    ]);
    await repository.assignSourceToKnowledgeBase(id, knowledgeBaseId);
    expect(
      await db.getRepository(SourceRecord).countBy({ knowledgeBaseId }),
    ).toBe(500);
  });
});
