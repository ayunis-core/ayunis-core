import { randomUUID } from 'crypto';
import { DataSource } from 'typeorm';
import type { MigrationInterface, QueryRunner } from 'typeorm';
import 'src/config/env';
import { typeormConfigRaw } from 'src/config/typeorm.config';
import { AddContextTokensToThreads1796111197662 } from 'src/db/migrations/1796111197662-AddContextTokensToThreads';
import { CreateThreadCompactionsTable1796111282809 } from 'src/db/migrations/1796111282809-CreateThreadCompactionsTable';

const migrations: MigrationInterface[] = [
  new AddContextTokensToThreads1796111197662(),
  new CreateThreadCompactionsTable1796111282809(),
];

describe('thread compaction migrations', () => {
  let db: DataSource;
  let runner: QueryRunner;
  let schema: string;

  beforeAll(async () => {
    db = new DataSource({
      ...typeormConfigRaw,
      entities: [],
      migrations: [],
      migrationsRun: false,
      synchronize: false,
      logging: false,
    });
    await db.initialize();
  }, 30_000);

  beforeEach(async () => {
    schema = `ayc1873_${randomUUID().replaceAll('-', '')}`;
    runner = db.createQueryRunner();
    await runner.connect();
    await runner.startTransaction();
    await runner.query(`CREATE SCHEMA "${schema}"`);
    await runner.query(`SET LOCAL search_path TO "${schema}"`);
    // The generated down statements name the indexes in "public", which
    // already holds the migrated schema; point them at the test schema.
    const query = runner.query.bind(runner);
    jest
      .spyOn(runner, 'query')
      .mockImplementation((sql: string, parameters?: unknown[]) =>
        query(sql.replaceAll('"public".', `"${schema}".`), parameters),
      );
    await runner.query('CREATE TABLE threads (id varchar PRIMARY KEY)');
    // Without a foreign key to threads, so that only the compaction's own
    // foreign key can remove it with its thread.
    await runner.query(`CREATE TABLE messages (
      id varchar PRIMARY KEY, "threadId" varchar NOT NULL
    )`);
    await runner.query(`INSERT INTO threads VALUES ('thread-a'), ('thread-b')`);
    await runner.query(`INSERT INTO messages VALUES
      ('a-1', 'thread-a'), ('a-2', 'thread-a'), ('a-3', 'thread-a'),
      ('a-4', 'thread-a'), ('b-1', 'thread-b'), ('b-2', 'thread-b')`);
  }, 30_000);

  afterEach(async () => {
    jest.restoreAllMocks();
    await runner.rollbackTransaction();
    await runner.release();
  }, 30_000);

  afterAll(async () => {
    if (db?.isInitialized) await db.destroy();
  }, 30_000);

  async function up(): Promise<void> {
    for (const migration of migrations) await migration.up(runner);
  }

  async function down(): Promise<void> {
    for (const migration of [...migrations].reverse()) {
      await migration.down(runner);
    }
  }

  async function compact(
    id: string,
    threadId: string,
    lastCompactedMessageId: string,
  ): Promise<void> {
    await runner.query(
      `INSERT INTO thread_compactions
         (id, thread_id, summary, last_compacted_message_id)
       VALUES ($1, $2, 'Zusammenfassung', $3)`,
      [id, threadId, lastCompactedMessageId],
    );
  }

  async function compactionIds(): Promise<string[]> {
    const rows: { id: string }[] = await runner.query(
      'SELECT id FROM thread_compactions ORDER BY id',
    );
    return rows.map((row) => row.id);
  }

  it('gives existing threads a context size of 0 and no compaction', async () => {
    await up();

    expect(
      await runner.query('SELECT id, context_tokens FROM threads ORDER BY id'),
    ).toEqual([
      { id: 'thread-a', context_tokens: 0 },
      { id: 'thread-b', context_tokens: 0 },
    ]);
    expect(await compactionIds()).toEqual([]);
  });

  it('discards a compaction when a rollback deletes its cut message, and keeps the earlier one', async () => {
    await up();
    await compact('a-early', 'thread-a', 'a-2');
    await compact('a-late', 'thread-a', 'a-3');
    await compact('b-only', 'thread-b', 'b-1');

    await runner.query(`DELETE FROM messages WHERE id = 'a-4'`);
    expect(await compactionIds()).toEqual(['a-early', 'a-late', 'b-only']);

    await runner.query(`DELETE FROM messages WHERE id = 'a-3'`);
    expect(await compactionIds()).toEqual(['a-early', 'b-only']);
  });

  it('discards the compactions of a deleted thread', async () => {
    await up();
    await compact('a-only', 'thread-a', 'a-2');
    await compact('b-early', 'thread-b', 'b-1');
    await compact('b-late', 'thread-b', 'b-2');

    await runner.query(`DELETE FROM threads WHERE id = 'thread-b'`);

    expect(await compactionIds()).toEqual(['a-only']);
  });

  it('reverts to the previous schema with the threads kept', async () => {
    await up();
    await compact('a-only', 'thread-a', 'a-2');

    await down();

    expect(
      await runner.query(
        `SELECT to_regclass('thread_compactions') AS "table",
           (SELECT count(*)::int FROM information_schema.columns
            WHERE table_schema = $1 AND table_name = 'threads'
              AND column_name = 'context_tokens') AS "columns"`,
        [schema],
      ),
    ).toEqual([{ table: null, columns: 0 }]);
    expect(await runner.query('SELECT id FROM threads ORDER BY id')).toEqual([
      { id: 'thread-a' },
      { id: 'thread-b' },
    ]);
  });
});
