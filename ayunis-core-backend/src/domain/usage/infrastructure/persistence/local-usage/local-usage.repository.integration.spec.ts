import { randomUUID } from 'crypto';
import type { UUID } from 'crypto';
import { DataSource, EntitySchema } from 'typeorm';
import type { PostgresConnectionOptions } from 'typeorm/driver/postgres/PostgresConnectionOptions';
import 'src/config/env';
import { typeormConfigRaw } from 'src/config/typeorm.config';
import { ModelProvider } from 'src/domain/models/domain/value-objects/model-provider.enum';
import { ConsumptionKind } from 'src/domain/usage/domain/consumptions/consumption';
import { AudioConsumption } from 'src/domain/usage/domain/consumptions/audio-consumption';
import { Usage } from 'src/domain/usage/domain/usage.entity';
import {
  ApiKeyAttribution,
  Attribution,
  UserAttribution,
} from 'src/domain/usage/domain/value-objects/attribution';
import { Charge } from 'src/domain/usage/domain/value-objects/charge';
import { ProviderModel } from 'src/domain/usage/domain/value-objects/provider-model';
import { UsageCategory } from 'src/domain/usage/domain/value-objects/usage-category.enum';
import { ApiKeyRecord } from 'src/iam/api-keys/infrastructure/repositories/local/schema/api-key.record';
import { UserRecord } from 'src/iam/users/infrastructure/repositories/local/schema/user.record';
import { LocalUsageRepository } from './local-usage.repository';
import { UsageMapper } from './mappers/usage.mapper';
import { UsageQueryMapper } from './mappers/usage-query.mapper';
import { AudioUsageRecord, UsageRecord } from './schema/usage.record';

function idOnlySchema<T>(target: new () => T, tableName: string) {
  return new EntitySchema<{ id: UUID }>({
    name: target.name,
    target,
    tableName,
    columns: { id: { type: 'uuid', primary: true } },
  });
}

const decimal = {
  type: 'decimal',
  nullable: true,
  transformer: {
    to: (value: number | null) => value,
    from: (value: string | null) => (value === null ? null : Number(value)),
  },
} as const;

// The usage table with its foreign keys to the principals.
const usageSchema = new EntitySchema<UsageRecord>({
  name: 'UsageRecord',
  target: UsageRecord,
  tableName: 'usage',
  inheritance: {
    pattern: 'STI',
    column: { name: 'consumption_kind', type: 'varchar' },
  },
  columns: {
    id: { type: 'uuid', primary: true },
    createdAt: { type: 'timestamp', createDate: true },
    updatedAt: { type: 'timestamp', updateDate: true },
    userId: { type: 'uuid', nullable: true },
    apiKeyId: { type: 'uuid', nullable: true },
    organizationId: { type: 'uuid' },
    attributionType: { name: 'attribution_type', type: 'varchar' },
    category: { type: 'varchar' },
    provider: { type: 'varchar' },
    modelName: { name: 'model_name', type: 'varchar' },
    cost: { ...decimal },
    creditsConsumed: { ...decimal },
    requestId: { type: 'uuid' },
  },
  relations: {
    user: {
      type: 'many-to-one',
      target: 'UserRecord',
      joinColumn: { name: 'userId' },
      onDelete: 'SET NULL',
    },
    apiKey: {
      type: 'many-to-one',
      target: 'ApiKeyRecord',
      joinColumn: { name: 'apiKeyId' },
      onDelete: 'SET NULL',
    },
  },
});

const audioUsageSchema = new EntitySchema<AudioUsageRecord>({
  name: 'AudioUsageRecord',
  target: AudioUsageRecord,
  type: 'entity-child',
  discriminatorValue: ConsumptionKind.AUDIO,
  columns: {
    audioSeconds: {
      name: 'audio_seconds',
      ...decimal,
    },
    eurPerAudioMinute: {
      name: 'eur_per_audio_minute',
      ...decimal,
    },
  },
});

const orgId: UUID = randomUUID();

describe('LocalUsageRepository', () => {
  let dataSource: DataSource;
  let schemaName: string;
  let repository: LocalUsageRepository;

  beforeAll(async () => {
    schemaName = `usage_repository_${randomUUID().replaceAll('-', '')}`;
    dataSource = new DataSource({
      ...(typeormConfigRaw as PostgresConnectionOptions),
      schema: schemaName,
      entities: [
        usageSchema,
        audioUsageSchema,
        idOnlySchema(UserRecord, 'users'),
        idOnlySchema(ApiKeyRecord, 'api_keys'),
      ],
      migrations: [],
      migrationsRun: false,
      logging: false,
    });
    await dataSource.initialize();
    const queryRunner = dataSource.createQueryRunner();
    await queryRunner.createSchema(schemaName, true);
    await queryRunner.release();
    await dataSource.synchronize();
    repository = new LocalUsageRepository(
      dataSource.getRepository(UsageRecord),
      dataSource.getRepository(UserRecord),
      dataSource.getRepository(ApiKeyRecord),
      new UsageMapper(),
      new UsageQueryMapper(),
    );
  }, 30_000);

  afterAll(async () => {
    if (!dataSource?.isInitialized) return;
    const queryRunner = dataSource.createQueryRunner();
    await queryRunner.dropSchema(schemaName, true, true);
    await queryRunner.release();
    await dataSource.destroy();
  }, 30_000);

  function transcription(attribution: Attribution): Usage {
    return new Usage({
      organizationId: orgId,
      attribution,
      category: UsageCategory.DOCUMENT_PROCESSING,
      consumption: new AudioConsumption({
        providerModel: new ProviderModel(
          ModelProvider.MISTRAL,
          'voxtral-mini-latest',
        ),
        seconds: 90,
        eurPerMinute: 0.006,
      }),
      charge: Charge.of(0.009, 1000),
      requestId: randomUUID(),
    });
  }

  async function stored(usage: Usage): Promise<Usage | undefined> {
    const entries = await repository.findByOrganization(orgId);
    return entries.find((entry) => entry.id === usage.id);
  }

  async function createUser(): Promise<UUID> {
    const id = randomUUID();
    await dataSource.getRepository(UserRecord).insert({ id });
    return id;
  }

  async function createApiKey(): Promise<UUID> {
    const id = randomUUID();
    await dataSource.getRepository(ApiKeyRecord).insert({ id });
    return id;
  }

  it('keeps the id of a user who still exists', async () => {
    const userId = await createUser();
    const usage = transcription(Attribution.user(userId));

    await repository.save(usage);

    expect((await stored(usage))?.attribution).toEqual(
      new UserAttribution(userId),
    );
  });

  it('records usage of a user deleted before it was recorded as that user with no id', async () => {
    const userId = await createUser();
    await dataSource.getRepository(UserRecord).delete({ id: userId });
    const usage = transcription(Attribution.user(userId));

    await repository.save(usage);

    const entry = await stored(usage);
    expect(entry?.attribution).toEqual(new UserAttribution(null));
    expect(entry?.category).toBe(UsageCategory.DOCUMENT_PROCESSING);
    expect(entry?.consumption).toEqual(usage.consumption);
    expect(entry?.charge).toEqual(usage.charge);
  });

  it('records usage of an API key deleted before it was recorded as that key with no id', async () => {
    const apiKeyId = await createApiKey();
    await dataSource.getRepository(ApiKeyRecord).delete({ id: apiKeyId });
    const usage = transcription(Attribution.apiKey(apiKeyId));

    await repository.save(usage);

    const entry = await stored(usage);
    expect(entry?.attribution).toEqual(new ApiKeyAttribution(null));
    expect(entry?.charge).toEqual(usage.charge);
  });
});
