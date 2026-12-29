import { randomUUID, type UUID } from 'crypto';
import { TransactionHost } from '@nestjs-cls/transactional';
import { TransactionalAdapterTypeOrm } from '@nestjs-cls/transactional-adapter-typeorm';
import { DataSource, EntitySchema } from 'typeorm';
import type { PostgresConnectionOptions } from 'typeorm/driver/postgres/PostgresConnectionOptions';
import 'src/config/env';
import { typeormConfigRaw } from 'src/config/typeorm.config';
import type { LocalThreadAssignmentsRepository } from './local-thread-assignments.repository';
import { LocalThreadsRepository } from './local-threads.repository';
import type { ThreadMapper } from './mappers/thread.mapper';
import { ThreadRecord } from './schema/thread.record';

// ts-jest drops the column types of the records, so the columns the update
// touches are declared explicitly.
const threadSchema = new EntitySchema<ThreadRecord>({
  name: 'ThreadRecord',
  target: ThreadRecord,
  tableName: 'threads',
  columns: {
    id: { type: 'varchar', primary: true },
    userId: { type: 'varchar' },
    workspaceId: { type: 'varchar', nullable: true },
    environmentId: { name: 'environment_id', type: 'varchar', nullable: true },
    updatedAt: { type: 'timestamp', updateDate: true },
  },
});

describe('Remote environment of a thread (PostgreSQL)', () => {
  let db: DataSource;
  let schema: string;
  let threads: LocalThreadsRepository;
  let owner: UUID;
  let threadId: UUID;
  const ratsprotokolle = randomUUID();
  const bauakten = randomUUID();

  beforeAll(async () => {
    schema = `ayc2710_${randomUUID().replaceAll('-', '')}`;
    db = new DataSource({
      ...(typeormConfigRaw as PostgresConnectionOptions),
      schema,
      entities: [threadSchema],
      migrations: [],
      migrationsRun: false,
      logging: false,
      // The membership condition names workspace_members unqualified.
      extra: { options: `-c search_path=${schema}` },
    });
    await db.initialize();
    const runner = db.createQueryRunner();
    await runner.createSchema(schema, true);
    await runner.release();
    await db.synchronize();
    await db.query(`CREATE TABLE workspace_members (
      id varchar PRIMARY KEY, "workspaceId" varchar NOT NULL,
      "userId" varchar NOT NULL
    )`);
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
    threads = new LocalThreadsRepository(
      db.getRepository(ThreadRecord),
      {} as ThreadMapper,
      {} as LocalThreadAssignmentsRepository,
      txHost,
    );
  }, 30_000);

  beforeEach(async () => {
    owner = randomUUID();
    threadId = randomUUID();
    await db
      .getRepository(ThreadRecord)
      .insert({ id: threadId, userId: owner, workspaceId: null });
  });

  afterAll(async () => {
    if (!db?.isInitialized) return;
    const runner = db.createQueryRunner();
    await runner.dropSchema(schema, true, true);
    await runner.release();
    await db.destroy();
  }, 30_000);

  const attach = (environmentId: UUID, userId: UUID = owner) =>
    threads.attachEnvironment({ threadId, userId, environmentId });

  async function attached(): Promise<string | null> {
    const record = await db
      .getRepository(ThreadRecord)
      .findOneByOrFail({ id: threadId });
    return record.environmentId;
  }

  it('attaches an environment to a chat without one, and the same one again', async () => {
    expect(await attach(ratsprotokolle)).toBe('attached');
    expect(await attach(ratsprotokolle)).toBe('attached');

    expect(await attached()).toBe(ratsprotokolle);
  });

  it('never replaces the environment a chat uses with another one', async () => {
    await attach(ratsprotokolle);

    expect(await attach(bauakten)).toBe('other_attached');
    expect(await attached()).toBe(ratsprotokolle);
  });

  it('leaves a chat with one environment when two are attached at once', async () => {
    const results = await Promise.all([
      attach(ratsprotokolle),
      attach(bauakten),
    ]);

    expect([...results].sort((a, b) => a.localeCompare(b))).toEqual([
      'attached',
      'other_attached',
    ]);
    const winner = results[0] === 'attached' ? ratsprotokolle : bauakten;
    expect(await attached()).toBe(winner);
  });

  it("refuses another user's chat and leaves it unchanged", async () => {
    expect(await attach(ratsprotokolle, randomUUID())).toBe('not_found');
    expect(await attached()).toBeNull();
  });
});
