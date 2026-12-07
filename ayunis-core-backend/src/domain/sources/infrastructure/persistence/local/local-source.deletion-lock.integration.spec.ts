import { randomUUID } from 'crypto';
import type { UUID } from 'crypto';
import { DataSource, EntitySchema } from 'typeorm';
import type { QueryRunner } from 'typeorm';
import type { TransactionHost } from '@nestjs-cls/transactional';
import type { TransactionalAdapterTypeOrm } from '@nestjs-cls/transactional-adapter-typeorm';
import type { PostgresConnectionOptions } from 'typeorm/driver/postgres/PostgresConnectionOptions';
import 'src/config/env';
import { typeormConfigRaw } from 'src/config/typeorm.config';
import { SourceStatus } from 'src/domain/sources/domain/source-status.enum';
import { SourceBusyError } from 'src/domain/sources/application/sources.errors';
import { LocalSourceRepository } from './local-source.repository';
import { SOURCE_DELETION_LOCK_TIMEOUT_MS } from './local-source-deletion.queries';
import { SourceRecord } from './schema/source.record';
import type { SourceMapper } from './mappers/source.mapper';
import type { SourceContentChunkMapper } from './mappers/source-content-chunk.mapper';

const sourceSchema = new EntitySchema<SourceRecord>({
  name: 'SourceRecord',
  target: SourceRecord,
  tableName: 'sources',
  columns: {
    id: { type: 'uuid', primary: true },
    status: { type: 'varchar' },
  },
});

describe('Source deletion lock', () => {
  let db: DataSource;
  let schema: string;
  const runners: QueryRunner[] = [];

  beforeAll(async () => {
    schema = `deletion_lock_${randomUUID().replaceAll('-', '')}`;
    db = new DataSource({
      ...(typeormConfigRaw as PostgresConnectionOptions),
      schema,
      entities: [sourceSchema],
      migrations: [],
      migrationsRun: false,
      logging: false,
      // The lock query is raw SQL with an unqualified table name.
      extra: { options: `-c search_path=${schema}` },
    });
    await db.initialize();
    const runner = db.createQueryRunner();
    await runner.createSchema(schema, true);
    await runner.release();
    await db.synchronize();
  }, 30_000);

  afterEach(async () => {
    for (const runner of runners.splice(0)) {
      if (runner.isTransactionActive) await runner.rollbackTransaction();
      await runner.release();
    }
  });

  afterAll(async () => {
    if (!db?.isInitialized) return;
    const runner = db.createQueryRunner();
    await runner.dropSchema(schema, true, true);
    await runner.release();
    await db.destroy();
  }, 30_000);

  async function insertSource(): Promise<UUID> {
    const id = randomUUID();
    await db
      .getRepository(SourceRecord)
      .insert({ id, status: SourceStatus.PROCESSING });
    return id;
  }

  async function openTransaction(): Promise<QueryRunner> {
    const runner = db.createQueryRunner();
    runners.push(runner);
    await runner.connect();
    await runner.startTransaction();
    return runner;
  }

  function repositoryIn(runner: QueryRunner): LocalSourceRepository {
    return new LocalSourceRepository(
      db.getRepository(SourceRecord),
      {} as SourceMapper,
      {} as SourceContentChunkMapper,
      { tx: runner.manager } as TransactionHost<TransactionalAdapterTypeOrm>,
    );
  }

  it(
    'fails with SourceBusyError instead of waiting for the statement timeout while indexing holds the source',
    async () => {
      const id = await insertSource();
      const indexing = await openTransaction();
      // The lock a foreign-key check takes when index rows for the source are inserted.
      await indexing.query(
        'SELECT 1 FROM sources WHERE id = $1 FOR KEY SHARE',
        [id],
      );
      const removal = await openTransaction();

      const startedAt = Date.now();
      await expect(
        repositoryIn(removal).lockForDeletion(id),
      ).rejects.toBeInstanceOf(SourceBusyError);
      expect(Date.now() - startedAt).toBeLessThan(
        SOURCE_DELETION_LOCK_TIMEOUT_MS + 2_000,
      );
    },
    SOURCE_DELETION_LOCK_TIMEOUT_MS + 10_000,
  );

  it('keeps the bound off the lock waits that follow in the same transaction', async () => {
    const id = await insertSource();
    const removal = await openTransaction();
    const lockTimeout = async () =>
      (
        (await removal.query(
          `SELECT current_setting('lock_timeout') AS value`,
        )) as {
          value: string;
        }[]
      )[0].value;
    const before = await lockTimeout();

    await expect(repositoryIn(removal).lockForDeletion(id)).resolves.toBe(true);

    expect(await lockTimeout()).toBe(before);
  });

  it('lets an overlapping removal find the source gone once the first one commits', async () => {
    const id = await insertSource();
    const first = await openTransaction();
    await expect(repositoryIn(first).lockForDeletion(id)).resolves.toBe(true);

    const second = await openTransaction();
    const secondLock = repositoryIn(second).lockForDeletion(id);
    await first.query('DELETE FROM sources WHERE id = $1', [id]);
    await first.commitTransaction();

    await expect(secondLock).resolves.toBe(false);
  });
});
