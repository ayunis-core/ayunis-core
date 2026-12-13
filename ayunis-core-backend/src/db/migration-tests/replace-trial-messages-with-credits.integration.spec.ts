import { randomUUID } from 'crypto';
import { DataSource } from 'typeorm';
import type { QueryRunner } from 'typeorm';
import 'src/config/env';
import { typeormConfigRaw } from 'src/config/typeorm.config';
import { ReplaceTrialMessagesWithCredits1797114335859 } from 'src/db/migrations/1797114335859-ReplaceTrialMessagesWithCredits';

const migration = new ReplaceTrialMessagesWithCredits1797114335859();
const withMessagesLeft = randomUUID();
const usedUp = randomUUID();
const overshot = randomUUID();
// The Core Connect sync ended trials by lowering the limit to the usage.
const endedBySync = randomUUID();
// A manual subscription only paused a trial; once it ended, messages were left.
const resumedAfterManualSubscription = randomUUID();

describe('ReplaceTrialMessagesWithCredits migration', () => {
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
    schema = `ayc2512_${randomUUID().replaceAll('-', '')}`;
    runner = db.createQueryRunner();
    await runner.connect();
    await runner.startTransaction();
    await runner.query(`CREATE SCHEMA "${schema}"`);
    await runner.query(`SET LOCAL search_path TO "${schema}"`);
    await runner.query(`CREATE TABLE trials (
      id character varying PRIMARY KEY,
      "orgId" character varying NOT NULL,
      "messagesSent" integer NOT NULL DEFAULT '0',
      "maxMessages" integer NOT NULL
    )`);
    await runner.query(
      `INSERT INTO trials (id, "orgId", "messagesSent", "maxMessages")
       VALUES ($1, $1, 2, 50), ($2, $2, 50, 50), ($3, $3, 51, 50),
              ($4, $4, 7, 7), ($5, $5, 10, 50)`,
      [
        withMessagesLeft,
        usedUp,
        overshot,
        endedBySync,
        resumedAfterManualSubscription,
      ],
    );
  }, 30_000);

  afterEach(async () => {
    await runner.rollbackTransaction();
    await runner.release();
  }, 30_000);

  afterAll(async () => {
    if (db?.isInitialized) await db.destroy();
  }, 30_000);

  async function allowances(): Promise<Record<string, number>> {
    const rows = (await runner.query(
      'SELECT id, "creditAllowance" FROM trials',
    )) as Array<{ id: string; creditAllowance: string }>;
    return Object.fromEntries(
      rows.map((row) => [row.id, Number(row.creditAllowance)]),
    );
  }

  it('gives every trial with messages left the full default allowance and used-up trials none', async () => {
    await migration.up(runner);

    expect(await allowances()).toEqual({
      [withMessagesLeft]: 15_000_000,
      [usedUp]: 0,
      [overshot]: 0,
      [endedBySync]: 0,
      [resumedAfterManualSubscription]: 15_000_000,
    });
  });

  it('counts every trial from the migration, not from its start', async () => {
    const [{ now }] = (await runner.query(
      'SELECT now()::timestamp AS now',
    )) as [{ now: Date }];

    await migration.up(runner);

    const rows = (await runner.query(
      'SELECT DISTINCT "countingSince" FROM trials',
    )) as Array<{ countingSince: Date }>;
    expect(rows).toEqual([{ countingSince: now }]);
    expect(
      await runner.query(
        `SELECT column_name FROM information_schema.columns
         WHERE table_schema = $1 AND table_name = 'trials'
         AND column_name IN ('messagesSent', 'maxMessages')`,
        [schema],
      ),
    ).toEqual([]);
  });

  it('restores unused default message trials on rollback and keeps used-up trials used up', async () => {
    await migration.up(runner);

    await migration.down(runner);

    const rows = (await runner.query(
      'SELECT id, "messagesSent", "maxMessages" FROM trials',
    )) as Array<{ id: string; messagesSent: number; maxMessages: number }>;
    expect(
      Object.fromEntries(
        rows.map(({ id, messagesSent, maxMessages }) => [
          id,
          { messagesSent, maxMessages },
        ]),
      ),
    ).toEqual({
      [withMessagesLeft]: { messagesSent: 0, maxMessages: 50 },
      [usedUp]: { messagesSent: 0, maxMessages: 0 },
      [overshot]: { messagesSent: 0, maxMessages: 0 },
      [endedBySync]: { messagesSent: 0, maxMessages: 0 },
      [resumedAfterManualSubscription]: { messagesSent: 0, maxMessages: 50 },
    });
  });
});
