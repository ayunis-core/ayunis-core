import { randomUUID } from 'crypto';
import type { UUID } from 'crypto';
import { DataSource, EntitySchema, type Repository } from 'typeorm';
import type { TransactionHost } from '@nestjs-cls/transactional';
import type { TransactionalAdapterTypeOrm } from '@nestjs-cls/transactional-adapter-typeorm';
import type { QueryRunner } from 'typeorm';
import type { PostgresConnectionOptions } from 'typeorm/driver/postgres/PostgresConnectionOptions';
import 'src/config/env';
import { typeormConfigRaw } from 'src/config/typeorm.config';
import { AddLedgerColumnsToUsage1796413763154 } from 'src/db/migrations/1796413763154-AddLedgerColumnsToUsage';
import { BackfillUsageLedgerColumns1796413763155 } from 'src/db/migrations/1796413763155-BackfillUsageLedgerColumns';
import { RequireUsageLedgerColumns1796413853719 } from 'src/db/migrations/1796413853719-RequireUsageLedgerColumns';
import type { ApiKeyRecord } from 'src/iam/api-keys/infrastructure/repositories/local/schema/api-key.record';
import type { UserRecord } from 'src/iam/users/infrastructure/repositories/local/schema/user.record';
import { LocalUsageRepository } from './local-usage.repository';
import { UsageMapper } from './mappers/usage.mapper';
import { UsageQueryMapper } from './mappers/usage-query.mapper';
import { UsageRecord } from './schema/usage.record';

// The columns the credit reads use.
const usageSchema = new EntitySchema<UsageRecord>({
  name: 'UsageRecord',
  target: UsageRecord,
  tableName: 'usage',
  columns: {
    id: { type: String, primary: true },
    createdAt: { type: 'timestamp' },
    userId: { type: String, nullable: true },
    apiKeyId: { type: String, nullable: true },
    organizationId: { type: String },
    attributionType: { name: 'attribution_type', type: String },
    creditsConsumed: { type: 'decimal', nullable: true },
  },
});

const migrations = [
  new AddLedgerColumnsToUsage1796413763154(),
  new BackfillUsageLedgerColumns1796413763155(),
  new RequireUsageLedgerColumns1796413853719(),
];

const orgId: UUID = randomUUID();
const userId: UUID = randomUUID();
const apiKeyId: UUID = randomUUID();
const monthStart = new Date('2026-03-01T00:00:00.000Z');

// The usage table as the previous migrations left it, reduced to the
// columns these migrations and the credit reads touch.
const PRE_LEDGER_USAGE = `CREATE TABLE "usage" (
  "id" character varying PRIMARY KEY,
  "createdAt" timestamp NOT NULL DEFAULT now(),
  "userId" character varying,
  "apiKeyId" character varying,
  "organizationId" character varying NOT NULL,
  "provider" character varying NOT NULL,
  "model_name" character varying NOT NULL,
  "inputTokens" integer NOT NULL,
  "outputTokens" integer NOT NULL,
  "totalTokens" integer NOT NULL,
  "creditsConsumed" numeric(16,6),
  "requestId" uuid NOT NULL,
  CONSTRAINT "CHK_usage_principal_not_both" CHECK ("userId" IS NULL OR "apiKeyId" IS NULL)
)`;

describe('usage ledger migrations', () => {
  let admin: DataSource;
  let dataSource: DataSource;
  let runner: QueryRunner;
  let database: string;

  beforeAll(async () => {
    const options = typeormConfigRaw as PostgresConnectionOptions;
    database = `usage_ledger_${randomUUID().replaceAll('-', '')}`;
    admin = new DataSource({
      ...options,
      entities: [],
      migrations: [],
      migrationsRun: false,
      logging: false,
    });
    await admin.initialize();
    await admin.query(`CREATE DATABASE "${database}"`);
    dataSource = new DataSource({
      ...options,
      database,
      entities: [usageSchema],
      migrations: [],
      migrationsRun: false,
      logging: false,
    });
    await dataSource.initialize();
    runner = dataSource.createQueryRunner();
    await runner.connect();
    await runner.query(PRE_LEDGER_USAGE);
  }, 30_000);

  afterAll(async () => {
    await runner?.release();
    if (dataSource?.isInitialized) await dataSource.destroy();
    if (admin?.isInitialized) {
      await admin.query(`DROP DATABASE IF EXISTS "${database}" WITH (FORCE)`);
      await admin.destroy();
    }
  }, 30_000);

  function insert(row: Record<string, unknown>): Promise<unknown> {
    const values: Record<string, unknown> = {
      id: randomUUID(),
      createdAt: new Date('2026-03-10T12:00:00.000Z'),
      organizationId: orgId,
      provider: 'mistral',
      model_name: 'mistral-large',
      requestId: randomUUID(),
      ...row,
    };
    const columns = Object.keys(values)
      .map((column) => `"${column}"`)
      .join(', ');
    const placeholders = Object.keys(values)
      .map((_, index) => `$${index + 1}`)
      .join(', ');
    return runner.query(
      `INSERT INTO "usage" (${columns}) VALUES (${placeholders})`,
      Object.values(values),
    );
  }

  const tokens = { inputTokens: 10, outputTokens: 5, totalTokens: 15 };
  const user = { attribution_type: 'user', userId };
  const ledgerTokens = {
    ...tokens,
    consumption_kind: 'tokens',
    category: 'chat',
  };

  it('backfills existing entries as tokens, api/api_key with an API key and chat/user otherwise', async () => {
    await insert({ id: 'user-entry', userId, ...tokens });
    await insert({ id: 'api-key-entry', apiKeyId, ...tokens });
    await insert({ id: 'deleted-principal-entry', ...tokens });

    for (const migration of migrations) await migration.up(runner);

    expect(
      await runner.query(
        `SELECT "id", "consumption_kind", "attribution_type", "category" FROM "usage" ORDER BY "id"`,
      ),
    ).toEqual([
      {
        id: 'api-key-entry',
        consumption_kind: 'tokens',
        attribution_type: 'api_key',
        category: 'api',
      },
      {
        id: 'deleted-principal-entry',
        consumption_kind: 'tokens',
        attribution_type: 'user',
        category: 'chat',
      },
      {
        id: 'user-entry',
        consumption_kind: 'tokens',
        attribution_type: 'user',
        category: 'chat',
      },
    ]);
  });

  describe('after the migrations', () => {
    beforeEach(async () => {
      await runner.query(`DELETE FROM "usage"`);
    });

    const creditReader = () =>
      new LocalUsageRepository(
        dataSource.getRepository(UsageRecord),
        {} as Repository<UserRecord>,
        {} as Repository<ApiKeyRecord>,
        new UsageMapper(),
        new UsageQueryMapper(),
        {} as TransactionHost<TransactionalAdapterTypeOrm>,
      );

    it.each([
      ['a token entry', { ...user, ...ledgerTokens }],
      [
        'a priced token entry',
        {
          ...user,
          ...ledgerTokens,
          eur_per_million_input_tokens: 2,
          eur_per_million_output_tokens: 8,
        },
      ],
      [
        'an audio entry',
        {
          ...user,
          category: 'recordings',
          consumption_kind: 'audio',
          audio_seconds: 92.5,
        },
      ],
      [
        'a page entry',
        {
          ...user,
          category: 'document_processing',
          consumption_kind: 'pages',
          pages: 3,
        },
      ],
      [
        'an API key entry',
        { attribution_type: 'api_key', apiKeyId, ...ledgerTokens },
      ],
      [
        'an organization entry',
        { attribution_type: 'organization', ...ledgerTokens },
      ],
      [
        'a user entry of a deleted user',
        { attribution_type: 'user', ...ledgerTokens },
      ],
    ])('accepts %s', async (_name, row) => {
      await expect(insert(row)).resolves.toBeDefined();
    });

    it.each([
      [
        'a token entry without token counts',
        { ...user, category: 'chat', consumption_kind: 'tokens' },
      ],
      [
        'an audio entry without seconds',
        { ...user, category: 'chat', consumption_kind: 'audio' },
      ],
      [
        'a page entry without pages',
        { ...user, category: 'chat', consumption_kind: 'pages' },
      ],
      [
        'an audio entry carrying token counts',
        {
          ...user,
          ...ledgerTokens,
          consumption_kind: 'audio',
          audio_seconds: 30,
        },
      ],
      [
        'a page entry carrying a token rate',
        {
          ...user,
          category: 'chat',
          consumption_kind: 'pages',
          pages: 1,
          eur_per_million_input_tokens: 2,
          eur_per_million_output_tokens: 8,
        },
      ],
      [
        'a token entry with half a token rate',
        { ...user, ...ledgerTokens, eur_per_million_input_tokens: 2 },
      ],
      [
        'an unknown consumption kind',
        { ...user, category: 'chat', consumption_kind: 'video' },
      ],
      [
        'an API key entry with a user',
        { ...ledgerTokens, attribution_type: 'api_key', apiKeyId, userId },
      ],
      [
        'an organization entry with a user',
        { ...ledgerTokens, attribution_type: 'organization', userId },
      ],
      [
        'an organization entry with an API key',
        { ...ledgerTokens, attribution_type: 'organization', apiKeyId },
      ],
      [
        'a user entry with an API key',
        { ...ledgerTokens, attribution_type: 'user', apiKeyId },
      ],
    ])('rejects %s', async (_name, row) => {
      await expect(insert(row)).rejects.toThrow(/check constraint/);
    });

    it('rejects an entry without attribution type, category or kind', async () => {
      await expect(insert({ ...ledgerTokens, userId })).rejects.toThrow(
        /null value/,
      );
      await expect(
        insert({ ...user, ...ledgerTokens, category: null }),
      ).rejects.toThrow(/null value/);
      await expect(
        insert({ ...user, ...ledgerTokens, consumption_kind: null }),
      ).rejects.toThrow(/null value/);
    });

    it('counts every attribution against the org budget and only user entries against personal limits', async () => {
      const pages = {
        category: 'document_processing',
        consumption_kind: 'pages',
        pages: 1,
      };
      await insert({ ...user, ...pages, creditsConsumed: 10 });
      await insert({
        attribution_type: 'api_key',
        apiKeyId,
        ...pages,
        creditsConsumed: 20,
      });
      await insert({
        attribution_type: 'organization',
        ...pages,
        creditsConsumed: 40,
      });
      const repository = creditReader();

      expect(await repository.getCreditsConsumed(orgId, monthStart)).toBe(70);
      expect(
        await repository.getTotalMonthlyCreditUsageForUser(
          orgId,
          userId,
          monthStart,
        ),
      ).toBe(10);
      expect(
        await repository.getMonthlyCreditUsagePerUser(
          orgId,
          [userId],
          monthStart,
        ),
      ).toEqual(new Map([[userId, 10]]));
      expect(
        await repository.getTotalMonthlyCreditUsageForApiKey(
          orgId,
          apiKeyId,
          monthStart,
        ),
      ).toBe(20);
    });

    it('sums a credit window across months from its start up to, but excluding, its end', async () => {
      const from = new Date('2026-01-20T08:00:00.000Z');
      const until = new Date('2026-03-05T08:00:00.000Z');
      const at = (createdAt: Date, creditsConsumed: number) =>
        insert({
          ...user,
          category: 'document_processing',
          consumption_kind: 'pages',
          pages: 1,
          createdAt,
          creditsConsumed,
        });
      await at(new Date('2026-01-20T07:59:59.000Z'), 1);
      await at(from, 10);
      await at(new Date('2026-02-15T12:00:00.000Z'), 100);
      await at(until, 1000);

      expect(await creditReader().getCreditsConsumed(orgId, from, until)).toBe(
        110,
      );
      expect(await creditReader().getCreditsConsumed(orgId, from)).toBe(1110);
    });
  });

  it('refuses to revert while entries of other kinds exist, and reverts once they are gone', async () => {
    await runner.query(`DELETE FROM "usage"`);
    await insert({ ...user, ...ledgerTokens });
    await insert({
      attribution_type: 'organization',
      category: 'recordings',
      consumption_kind: 'audio',
      audio_seconds: 12.5,
    });
    const [add, backfill, require] = migrations;

    await require.down(runner);
    await expect(backfill.down(runner)).rejects.toThrow(
      '1 usage entries did not consume tokens',
    );

    await runner.query(
      `DELETE FROM "usage" WHERE "consumption_kind" = 'audio'`,
    );
    await backfill.down(runner);
    await add.down(runner);
    await expect(insert({ userId, apiKeyId, ...tokens })).rejects.toThrow(
      /CHK_usage_principal_not_both/,
    );
    await expect(insert({ userId })).rejects.toThrow(/null value/);
  });
});
