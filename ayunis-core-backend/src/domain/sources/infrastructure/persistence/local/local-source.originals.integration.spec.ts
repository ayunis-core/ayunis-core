import { TransactionHost } from '@nestjs-cls/transactional';
import { TransactionalAdapterTypeOrm } from '@nestjs-cls/transactional-adapter-typeorm';
import { randomUUID } from 'crypto';
import type { UUID } from 'crypto';
import { DataSource, EntitySchema } from 'typeorm';
import type { PostgresConnectionOptions } from 'typeorm/driver/postgres/PostgresConnectionOptions';
import 'src/config/env';
import { typeormConfigRaw } from 'src/config/typeorm.config';
import { SourceStatus } from 'src/domain/sources/domain/source-status.enum';
import { LocalSourceRepository } from './local-source.repository';
import { SourceRecord } from './schema/source.record';
import type { SourceMapper } from './mappers/source.mapper';
import type { SourceContentChunkMapper } from './mappers/source-content-chunk.mapper';

const sourceSchema = new EntitySchema<SourceRecord>({
  name: 'SourceRecord',
  target: SourceRecord,
  tableName: 'sources',
  columns: {
    id: { type: 'varchar', primary: true },
    status: { type: 'varchar' },
    storageKey: { type: 'varchar', nullable: true },
    replacesSourceId: { type: 'varchar', nullable: true },
    createdAt: { type: 'timestamp' },
  },
});

const threadAssignmentSchema = new EntitySchema({
  name: 'ThreadSourceAssignment',
  tableName: 'thread_source_assignments',
  columns: {
    threadId: { type: 'varchar', primary: true },
    sourceId: { type: 'varchar', primary: true },
    originSkillId: { type: 'uuid', nullable: true },
  },
});

const HOUR_MS = 60 * 60 * 1000;
const hoursAgo = (hours: number) => new Date(Date.now() - hours * HOUR_MS);

describe('Forgetting processed originals', () => {
  let dataSource: DataSource;
  let schemaName: string;
  let repository: LocalSourceRepository;

  beforeAll(async () => {
    schemaName = `originals_${randomUUID().replaceAll('-', '')}`;
    dataSource = new DataSource({
      ...(typeormConfigRaw as PostgresConnectionOptions),
      schema: schemaName,
      entities: [sourceSchema, threadAssignmentSchema],
      migrations: [],
      migrationsRun: false,
      // The query is raw SQL with unqualified table names, so every pooled
      // connection must resolve them inside the throwaway schema.
      extra: { options: `-c search_path=${schemaName}` },
    });
    await dataSource.initialize();
    const queryRunner = dataSource.createQueryRunner();
    await queryRunner.createSchema(schemaName, true);
    await queryRunner.release();
    await dataSource.synchronize();
    repository = new LocalSourceRepository(
      dataSource.getRepository(SourceRecord),
      {} as SourceMapper,
      {} as SourceContentChunkMapper,
      createTransactionHost(dataSource),
    );
  }, 30_000);

  beforeEach(async () => {
    await dataSource.getRepository('ThreadSourceAssignment').clear();
    await dataSource.getRepository(SourceRecord).clear();
  });

  afterAll(async () => {
    if (!dataSource.isInitialized) return;
    const queryRunner = dataSource.createQueryRunner();
    await queryRunner.dropSchema(schemaName, true, true);
    await queryRunner.release();
    await dataSource.destroy();
  }, 30_000);

  async function insertSource(
    storageKey: string,
    overrides: Partial<
      Pick<SourceRecord, 'status' | 'replacesSourceId' | 'createdAt'>
    > = {},
  ): Promise<UUID> {
    const id = randomUUID();
    await dataSource.getRepository(SourceRecord).insert({
      id,
      storageKey,
      status: SourceStatus.READY,
      createdAt: hoursAgo(0),
      ...overrides,
    });
    return id;
  }

  function addToThread(sourceId: UUID, originSkillId: UUID | null = null) {
    return dataSource
      .getRepository('ThreadSourceAssignment')
      .insert({ threadId: randomUUID(), sourceId, originSkillId });
  }

  async function forget(limit = 100): Promise<string[]> {
    const keys = await repository.forgetProcessedOriginals(hoursAgo(24), limit);
    return keys.sort((a, b) => a.localeCompare(b));
  }

  async function remainingKeys(): Promise<(string | null)[]> {
    const sources = await dataSource.getRepository(SourceRecord).find();
    return sources.flatMap(({ storageKey }) => storageKey ?? []);
  }

  it('forgets a file outside chats as soon as it is processed, and only once', async () => {
    await insertSource('document.pdf');

    await expect(forget()).resolves.toEqual(['document.pdf']);
    await expect(remainingKeys()).resolves.toEqual([]);
    await expect(forget()).resolves.toEqual([]);
  });

  it('keeps the original of a file that is not processed successfully', async () => {
    const unprocessed = [
      SourceStatus.PROCESSING,
      SourceStatus.FAILED,
      SourceStatus.REINDEXING,
    ];
    for (const status of unprocessed) {
      await insertSource(status, { status, createdAt: hoursAgo(100) });
    }

    await expect(forget()).resolves.toEqual([]);
    await expect(remainingKeys()).resolves.toHaveLength(unprocessed.length);
  });

  it('keeps a file uploaded to a chat until the cutoff', async () => {
    await addToThread(
      await insertSource('recent.pdf', { createdAt: hoursAgo(23) }),
    );
    await addToThread(
      await insertSource('old.pdf', { createdAt: hoursAgo(25) }),
    );

    await expect(forget()).resolves.toEqual(['old.pdf']);
    await expect(remainingKeys()).resolves.toEqual(['recent.pdf']);
  });

  it('keeps a chat upload that another chat got from a skill', async () => {
    const source = await insertSource('shared.pdf');
    await addToThread(source, randomUUID());
    await addToThread(source);

    await expect(forget()).resolves.toEqual([]);
  });

  it('does not keep a file that only a skill brought into a chat', async () => {
    await addToThread(await insertSource('skill.pdf'), randomUUID());

    await expect(forget()).resolves.toEqual(['skill.pdf']);
  });

  it('keeps a workbook until its last sheet is processed', async () => {
    await insertSource('budget.xlsx');
    const lastSheet = await insertSource('budget.xlsx', {
      status: SourceStatus.PROCESSING,
    });

    await expect(forget()).resolves.toEqual([]);
    await expect(remainingKeys()).resolves.toHaveLength(2);

    await dataSource
      .getRepository(SourceRecord)
      .update({ id: lastSheet }, { status: SourceStatus.READY });

    await expect(forget()).resolves.toEqual(['budget.xlsx']);
    await expect(remainingKeys()).resolves.toEqual([]);
  });

  it('keeps the original of a synced version that a retried job may still resume from', async () => {
    await insertSource('next-version.pdf', { replacesSourceId: randomUUID() });

    await expect(forget()).resolves.toEqual([]);
  });

  it('forgets a backlog in batches', async () => {
    for (let index = 0; index < 5; index += 1) {
      await insertSource(`document-${index}.pdf`);
    }

    await expect(forget(2)).resolves.toHaveLength(2);
    await expect(remainingKeys()).resolves.toHaveLength(3);
  });

  it('leaves a source alone that another transaction is changing', async () => {
    const locked = await insertSource('locked.pdf');
    await insertSource('free.pdf');

    await dataSource.transaction(async (manager) => {
      await manager.query('SELECT 1 FROM sources WHERE id = $1 FOR UPDATE', [
        locked,
      ]);

      await expect(forget()).resolves.toEqual(['free.pdf']);
    });
    await expect(forget()).resolves.toEqual(['locked.pdf']);
  });
});

function createTransactionHost(
  dataSource: DataSource,
): TransactionHost<TransactionalAdapterTypeOrm> {
  const adapter = new TransactionalAdapterTypeOrm({
    dataSourceToken: DataSource,
  });
  return new TransactionHost<TransactionalAdapterTypeOrm>({
    ...adapter.optionsFactory(dataSource),
    connectionName: undefined,
    enableTransactionProxy: false,
    defaultTxOptions: {},
    extraProviderTokens: [],
  });
}
