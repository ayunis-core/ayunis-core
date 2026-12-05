import { randomUUID } from 'crypto';
import { DataSource } from 'typeorm';
import type { QueryRunner } from 'typeorm';
import 'src/config/env';
import { typeormConfigRaw } from 'src/config/typeorm.config';
import { FailOrphanedUrlCrawlSources1796482034168 } from 'src/db/migrations/1796482034168-FailOrphanedUrlCrawlSources';

const UNCHANGED_AT = '2026-12-01 00:00:00';

describe('FailOrphanedUrlCrawlSources migration', () => {
  let db: DataSource;
  let runner: QueryRunner;
  let schema: string;
  const migration = new FailOrphanedUrlCrawlSources1796482034168();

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
    schema = `ayc000_${randomUUID().replaceAll('-', '')}`;
    runner = db.createQueryRunner();
    await runner.connect();
    await runner.createSchema(schema, true);
    await runner.query(`SET search_path TO "${schema}"`);
    await runner.query(
      `CREATE TABLE sources (id varchar PRIMARY KEY, "textType" varchar, status varchar NOT NULL,
        "processingError" text, "processingErrorCode" varchar, "processingStartedAt" timestamp,
        "updatedAt" timestamp NOT NULL)`,
    );
    await runner.query(
      `INSERT INTO sources VALUES
        ('waiting-crawl', 'web', 'processing', NULL, NULL, NULL, $1),
        ('started-crawl', 'web', 'processing', NULL, NULL, $1, $1),
        ('queued-upload', 'file', 'processing', NULL, NULL, NULL, $1),
        ('ready-website', 'web', 'ready', NULL, NULL, NULL, $1),
        ('failed-website', 'web', 'failed', 'Not found', 'DOCUMENT_UNREADABLE', NULL, $1)`,
      [UNCHANGED_AT],
    );
  }, 30_000);
  afterEach(async () => {
    await runner.query('SET search_path TO public');
    await runner.dropSchema(schema, true, true);
    await runner.release();
  }, 30_000);
  afterAll(async () => {
    if (db?.isInitialized) await db.destroy();
  });

  async function rows(): Promise<Record<string, unknown>[]> {
    return runner.query(
      `SELECT id, status, "processingErrorCode", "updatedAt" > $1 AS touched
       FROM sources ORDER BY id`,
      [UNCHANGED_AT],
    );
  }

  it('fails only processing web sources and leaves every other source as it was, also when run again', async () => {
    await migration.up(runner);
    const once = await rows();
    await migration.up(runner);

    expect(once).toEqual([
      {
        id: 'failed-website',
        status: 'failed',
        processingErrorCode: 'DOCUMENT_UNREADABLE',
        touched: false,
      },
      {
        id: 'queued-upload',
        status: 'processing',
        processingErrorCode: null,
        touched: false,
      },
      {
        id: 'ready-website',
        status: 'ready',
        processingErrorCode: null,
        touched: false,
      },
      {
        id: 'started-crawl',
        status: 'failed',
        processingErrorCode: 'PROCESSING_FAILED',
        touched: true,
      },
      {
        id: 'waiting-crawl',
        status: 'failed',
        processingErrorCode: 'PROCESSING_FAILED',
        touched: true,
      },
    ]);
    expect(await rows()).toEqual(once);
  });
});
