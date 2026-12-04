import { randomUUID } from 'crypto';
import type { UUID } from 'crypto';
import { DataSource, EntitySchema } from 'typeorm';
import type { PostgresConnectionOptions } from 'typeorm/driver/postgres/PostgresConnectionOptions';
import 'src/config/env';
import { typeormConfigRaw } from 'src/config/typeorm.config';
import { UsageCategory } from 'src/domain/usage/domain/value-objects/usage-category.enum';
import { UsageQueryMapper } from 'src/domain/usage/infrastructure/persistence/local-usage/mappers/usage-query.mapper';
import { UsageRecord } from 'src/domain/usage/infrastructure/persistence/local-usage/schema/usage.record';
import { getCategoryTimeSeries } from './get-category-time-series.db-query';
import { getUsageAggregateStats } from './get-usage-aggregate-stats.db-query';

const usageSchema = new EntitySchema<UsageRecord>({
  name: 'UsageRecord',
  target: UsageRecord,
  tableName: 'usage',
  columns: {
    id: { type: String, primary: true },
    createdAt: { type: 'timestamp' },
    organizationId: { type: String },
    userId: { type: String, nullable: true },
    category: { type: String },
    creditsConsumed: {
      type: 'decimal',
      precision: 16,
      scale: 6,
      nullable: true,
    },
  },
});

const orgId = randomUUID();
const otherOrgId = randomUUID();
const startDate = new Date('2026-03-01T00:00:00.000Z');
const endDate = new Date('2026-04-01T00:00:00.000Z');

describe('getCategoryTimeSeries', () => {
  let dataSource: DataSource;
  let schemaName: string;

  beforeAll(async () => {
    schemaName = `category_usage_${randomUUID().replaceAll('-', '')}`;
    dataSource = new DataSource({
      ...(typeormConfigRaw as PostgresConnectionOptions),
      schema: schemaName,
      entities: [usageSchema],
      migrations: [],
      migrationsRun: false,
      logging: false,
    });
    await dataSource.initialize();
    const queryRunner = dataSource.createQueryRunner();
    await queryRunner.createSchema(schemaName, true);
    await queryRunner.release();
    await dataSource.synchronize();
    await seed(dataSource);
  }, 30_000);

  afterAll(async () => {
    if (!dataSource.isInitialized) return;
    const queryRunner = dataSource.createQueryRunner();
    await queryRunner.dropSchema(schemaName, true, true);
    await queryRunner.release();
    await dataSource.destroy();
  }, 30_000);

  async function categoryUsage(organizationId: UUID) {
    const rows = await getCategoryTimeSeries({
      usageRepository: dataSource.getRepository(UsageRecord),
      organizationId,
      startDate,
      endDate,
    });
    return new UsageQueryMapper().mapCategoryTimeSeriesRows(rows);
  }

  it("sums the organization's credits per category and day in the period, counting unpriced entries as 0 and listing categories without entries", async () => {
    const usage = await categoryUsage(orgId);

    expect(
      usage.map(({ category, credits, timeSeriesData }) => [
        category,
        credits,
        timeSeriesData.map((point) => [
          point.date.toISOString(),
          point.credits,
          point.requests,
        ]),
      ]),
    ).toEqual([
      [
        UsageCategory.CHAT,
        7.5,
        [
          ['2026-03-10T00:00:00.000Z', 7.5, 3],
          ['2026-03-11T00:00:00.000Z', 0, 1],
        ],
      ],
      [UsageCategory.RECORDINGS, 0, []],
      [
        UsageCategory.DOCUMENT_PROCESSING,
        1.25,
        [['2026-03-11T00:00:00.000Z', 1.25, 1]],
      ],
      [UsageCategory.API, 4, [['2026-03-10T00:00:00.000Z', 4, 1]]],
    ]);
  });

  it("does not include another organization's credits", async () => {
    const usage = await categoryUsage(otherOrgId);

    expect(usage.map(({ category, credits }) => [category, credits])).toEqual([
      [UsageCategory.CHAT, 0],
      [UsageCategory.RECORDINGS, 50],
      [UsageCategory.DOCUMENT_PROCESSING, 0],
      [UsageCategory.API, 0],
    ]);
  });

  it("adds up to the period's total credits", async () => {
    const usage = await categoryUsage(orgId);
    const stats = await getUsageAggregateStats(
      dataSource.getRepository(UsageRecord),
      orgId,
      startDate,
      endDate,
    );

    expect(usage.reduce((sum, { credits }) => sum + credits, 0)).toBe(
      Number(stats?.totalCredits),
    );
  });
});

async function seed(dataSource: DataSource): Promise<void> {
  const row = (
    organizationId: UUID,
    category: UsageCategory,
    creditsConsumed: number | null,
    createdAt: Date,
  ) => ({
    id: randomUUID(),
    organizationId,
    userId: null,
    category,
    creditsConsumed,
    createdAt,
  });
  const march10 = new Date('2026-03-10T12:00:00.000Z');
  const march11 = new Date('2026-03-11T12:00:00.000Z');
  await dataSource
    .createQueryBuilder()
    .insert()
    .into(usageSchema)
    .values([
      row(orgId, UsageCategory.CHAT, 5, march10),
      row(orgId, UsageCategory.CHAT, 2.5, march10),
      row(orgId, UsageCategory.CHAT, null, march10),
      row(orgId, UsageCategory.CHAT, null, march11),
      row(orgId, UsageCategory.API, 4, march10),
      row(orgId, UsageCategory.DOCUMENT_PROCESSING, 1.25, march11),
      row(orgId, UsageCategory.CHAT, 100, new Date('2026-02-28T12:00:00.000Z')),
      row(orgId, UsageCategory.API, 100, new Date('2026-04-01T12:00:00.000Z')),
      row(otherOrgId, UsageCategory.RECORDINGS, 50, march10),
    ])
    .execute();
}
