import { randomUUID } from 'crypto';
import { DataSource } from 'typeorm';
import type { QueryRunner } from 'typeorm';
import 'src/config/env';
import { typeormConfigRaw } from 'src/config/typeorm.config';
import { AddModelAliases1796143057597 } from 'src/db/migrations/1796143057597-AddModelAliases';

describe('add model aliases migration', () => {
  let db: DataSource;
  let runner: QueryRunner;
  let schema: string;
  const migration = new AddModelAliases1796143057597();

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
    schema = `ayc1705_${randomUUID().replaceAll('-', '')}`;
    runner = db.createQueryRunner();
    await runner.connect();
    await runner.createSchema(schema, true);
    await runner.query(`SET search_path TO "${schema}"`);
    await runner.query(`CREATE TABLE models (
      id varchar PRIMARY KEY, type text NOT NULL, name text NOT NULL,
      provider text NOT NULL, "isArchived" boolean NOT NULL DEFAULT false,
      "createdAt" timestamp NOT NULL DEFAULT now()
    )`);
  });

  afterEach(async () => {
    await runner.query('SET search_path TO public');
    await runner.dropSchema(schema, true, true);
    await runner.release();
  });

  afterAll(async () => {
    if (db?.isInitialized) await db.destroy();
  });

  async function aliases(): Promise<
    Array<{ id: string; aliases: string[] | null }>
  > {
    return (await runner.query(
      'SELECT id, aliases FROM models ORDER BY id',
    )) as Array<{ id: string; aliases: string[] | null }>;
  }

  it('keeps existing API integrations working by backfilling the provider name as alias', async () => {
    await runner.query(`INSERT INTO models (id, type, name, provider) VALUES
      ('1', 'language', 'gpt-4.1', 'azure'),
      ('2', 'language', 'mistral-large-latest', 'mistral'),
      ('3', 'embedding', 'text-embedding-3-large', 'azure'),
      ('4', 'image-generation', 'gpt-image-1', 'azure')`);

    await migration.up(runner);

    expect(await aliases()).toEqual([
      { id: '1', aliases: ['gpt-4.1'] },
      { id: '2', aliases: ['mistral-large-latest'] },
      { id: '3', aliases: null },
      { id: '4', aliases: null },
    ]);
  });

  it('gives a name used by several providers to the active, oldest model and suffixes the others', async () => {
    await runner.query(`INSERT INTO models (id, type, name, provider, "isArchived", "createdAt") VALUES
      ('1', 'language', 'llama-3.3-70b', 'ollama', true, '2024-01-01'),
      ('2', 'language', 'llama-3.3-70b', 'stackit', false, '2025-01-01'),
      ('3', 'language', 'llama-3.3-70b', 'synaforce', false, '2025-06-01')`);

    await migration.up(runner);

    expect(await aliases()).toEqual([
      { id: '1', aliases: ['llama-3.3-70b-ollama'] },
      { id: '2', aliases: ['llama-3.3-70b'] },
      { id: '3', aliases: ['llama-3.3-70b-synaforce'] },
    ]);
  });

  it('falls back to the model id when the provider suffix is already a model name', async () => {
    await runner.query(`INSERT INTO models (id, type, name, provider, "createdAt") VALUES
      ('1', 'language', 'llama', 'ollama', '2024-01-01'),
      ('2', 'language', 'llama', 'stackit', '2025-01-01'),
      ('3', 'language', 'llama-stackit', 'openai', '2025-01-01')`);

    await migration.up(runner);

    expect(await aliases()).toEqual([
      { id: '1', aliases: ['llama'] },
      { id: '2', aliases: ['llama-2'] },
      { id: '3', aliases: ['llama-stackit'] },
    ]);
  });

  it('rejects a language model without an alias', async () => {
    await migration.up(runner);

    await expect(
      runner.query(`INSERT INTO models (id, type, name, provider, aliases)
        VALUES ('1', 'language', 'gpt-5', 'azure', '{}')`),
    ).rejects.toMatchObject({ code: '23514' });
  });
});
