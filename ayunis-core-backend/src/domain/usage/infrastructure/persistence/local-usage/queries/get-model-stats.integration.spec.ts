import { randomUUID } from 'crypto';
import type { UUID } from 'crypto';
import { DataSource, EntitySchema } from 'typeorm';
import type { PostgresConnectionOptions } from 'typeorm/driver/postgres/PostgresConnectionOptions';
import 'src/config/env';
import { typeormConfigRaw } from 'src/config/typeorm.config';
import { ModelProvider } from 'src/domain/models/domain/value-objects/model-provider.enum';
import { UsageQueryMapper } from 'src/domain/usage/infrastructure/persistence/local-usage/mappers/usage-query.mapper';
import { UsageRecord } from 'src/domain/usage/infrastructure/persistence/local-usage/schema/usage.record';
import type { GetModelStatsParams } from './get-model-stats.db-query';
import { getModelStats } from './get-model-stats.db-query';

const usageSchema = new EntitySchema<UsageRecord>({
  name: 'UsageRecord',
  target: UsageRecord,
  tableName: 'usage',
  columns: {
    id: { type: String, primary: true },
    createdAt: { type: 'timestamp' },
    organizationId: { type: String },
    provider: { type: String },
    modelName: { name: 'model_name', type: String },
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
const inRange = new Date('2026-03-10T12:00:00.000Z');

describe('getModelStats', () => {
  let dataSource: DataSource;
  let schemaName: string;

  beforeAll(async () => {
    schemaName = `model_stats_${randomUUID().replaceAll('-', '')}`;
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

  async function distribution(
    filters: Partial<GetModelStatsParams> = {},
  ): Promise<Array<[string, string, string, number, number]>> {
    const rows = await getModelStats({
      usageRepository: dataSource.getRepository(UsageRecord),
      organizationId: orgId,
      startDate: new Date('2026-03-01T00:00:00.000Z'),
      endDate: new Date('2026-04-01T00:00:00.000Z'),
      ...filters,
    });
    return new UsageQueryMapper()
      .mapModelStatsToDistribution(rows)
      .items.map((item) => [
        item.provider,
        item.modelName,
        item.displayName,
        item.credits,
        item.requests,
      ]);
  }

  it('groups credits by the recorded provider and model name, keeping a model name under two providers apart', async () => {
    expect(await distribution()).toEqual([
      [
        ModelProvider.MISTRAL,
        'mistral-large-latest',
        'mistral-large-latest (mistral)',
        7.5,
        2,
      ],
      [
        ModelProvider.STACKIT,
        'mistral-large-latest',
        'mistral-large-latest (stackit)',
        4,
        1,
      ],
      [ModelProvider.OPENAI, 'gpt-4o', 'gpt-4o (openai)', 1.25, 2],
    ]);
  });

  it('filters by provider and model name together', async () => {
    expect(
      await distribution({
        provider: ModelProvider.STACKIT,
        modelName: 'mistral-large-latest',
      }),
    ).toEqual([
      [
        ModelProvider.STACKIT,
        'mistral-large-latest',
        'mistral-large-latest (stackit)',
        4,
        1,
      ],
    ]);
  });
});

async function seed(dataSource: DataSource): Promise<void> {
  const row = (
    organizationId: UUID,
    provider: ModelProvider,
    modelName: string,
    creditsConsumed: number | null,
    createdAt = inRange,
  ) => ({
    id: randomUUID(),
    organizationId,
    provider,
    modelName,
    creditsConsumed,
    createdAt,
  });
  await dataSource
    .createQueryBuilder()
    .insert()
    .into(usageSchema)
    .values([
      row(orgId, ModelProvider.MISTRAL, 'mistral-large-latest', 5),
      row(orgId, ModelProvider.MISTRAL, 'mistral-large-latest', 2.5),
      row(orgId, ModelProvider.STACKIT, 'mistral-large-latest', 4),
      row(orgId, ModelProvider.OPENAI, 'gpt-4o', 1.25),
      row(orgId, ModelProvider.OPENAI, 'gpt-4o', null),
      row(
        orgId,
        ModelProvider.OPENAI,
        'gpt-4o',
        100,
        new Date('2026-02-28T23:59:59.000Z'),
      ),
      row(otherOrgId, ModelProvider.MISTRAL, 'mistral-large-latest', 50),
    ])
    .execute();
}
