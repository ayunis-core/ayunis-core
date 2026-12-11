import { randomUUID } from 'crypto';
import type { UUID } from 'crypto';
import { TransactionHost } from '@nestjs-cls/transactional';
import { TransactionalAdapterTypeOrm } from '@nestjs-cls/transactional-adapter-typeorm';
import { DataSource, EntitySchema } from 'typeorm';
import type { PostgresConnectionOptions } from 'typeorm/driver/postgres/PostgresConnectionOptions';
import 'src/config/env';
import { typeormConfigRaw } from 'src/config/typeorm.config';
import { ConsumptionKind } from 'src/domain/usage/domain/consumptions/consumption';
import { ApiKeyRecord } from 'src/iam/api-keys/infrastructure/repositories/local/schema/api-key.record';
import { OrgRecord } from 'src/iam/orgs/infrastructure/repositories/local/schema/org.record';
import { UserRecord } from 'src/iam/users/infrastructure/repositories/local/schema/user.record';
import { LocalUsageRepository } from 'src/domain/usage/infrastructure/persistence/local-usage/local-usage.repository';
import { UsageMapper } from 'src/domain/usage/infrastructure/persistence/local-usage/mappers/usage.mapper';
import { UsageQueryMapper } from 'src/domain/usage/infrastructure/persistence/local-usage/mappers/usage-query.mapper';
import {
  AudioUsageRecord,
  UsageRecord,
} from 'src/domain/usage/infrastructure/persistence/local-usage/schema/usage.record';

function idOnlySchema<T>(
  target: new () => T,
  tableName: string,
  type: 'uuid' | 'varchar' = 'uuid',
) {
  return new EntitySchema<{ id: UUID }>({
    name: target.name,
    target,
    tableName,
    columns: { id: { type, primary: true } },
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

// The usage table with its foreign keys to the organization and the
// principals. Entry and organization ids are varchar, as in production.
const usageSchema = new EntitySchema<UsageRecord>({
  name: 'UsageRecord',
  target: UsageRecord,
  tableName: 'usage',
  inheritance: {
    pattern: 'STI',
    column: { name: 'consumption_kind', type: 'varchar' },
  },
  columns: {
    id: { type: 'varchar', primary: true },
    createdAt: { type: 'timestamp', createDate: true },
    updatedAt: { type: 'timestamp', updateDate: true },
    userId: { type: 'uuid', nullable: true },
    apiKeyId: { type: 'uuid', nullable: true },
    organizationId: { type: 'varchar', nullable: true },
    anonymousOrganizationId: {
      name: 'anonymous_organization_id',
      type: 'varchar',
      nullable: true,
    },
    attributionType: { name: 'attribution_type', type: 'varchar' },
    category: { type: 'varchar' },
    provider: { type: 'varchar' },
    modelName: { name: 'model_name', type: 'varchar' },
    cost: { ...decimal },
    creditsConsumed: { ...decimal },
    requestId: { type: 'uuid' },
  },
  checks: [
    {
      expression: `num_nonnulls("organizationId", "anonymous_organization_id") = 1`,
    },
  ],
  relations: {
    organization: {
      type: 'many-to-one',
      target: 'OrgRecord',
      joinColumn: { name: 'organizationId' },
      onDelete: 'RESTRICT',
    },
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

export async function createUsageDataSource(): Promise<DataSource> {
  const schema = `usage_${randomUUID().replaceAll('-', '')}`;
  const dataSource = new DataSource({
    ...(typeormConfigRaw as PostgresConnectionOptions),
    schema,
    entities: [
      usageSchema,
      audioUsageSchema,
      idOnlySchema(UserRecord, 'users'),
      idOnlySchema(ApiKeyRecord, 'api_keys'),
      idOnlySchema(OrgRecord, 'orgs', 'varchar'),
    ],
    migrations: [],
    migrationsRun: false,
    logging: false,
  });
  await dataSource.initialize();
  const queryRunner = dataSource.createQueryRunner();
  await queryRunner.createSchema(schema, true);
  await queryRunner.release();
  await dataSource.synchronize();
  return dataSource;
}

export async function dropUsageDataSource(
  dataSource: DataSource | undefined,
): Promise<void> {
  if (!dataSource?.isInitialized) return;
  const { schema } = dataSource.options as PostgresConnectionOptions;
  const queryRunner = dataSource.createQueryRunner();
  await queryRunner.dropSchema(schema!, true, true);
  await queryRunner.release();
  await dataSource.destroy();
}

export function createTransactionHost(
  dataSource: DataSource,
): TransactionHost<TransactionalAdapterTypeOrm> {
  const adapter = new TransactionalAdapterTypeOrm({
    dataSourceToken: DataSource,
  });
  return new TransactionHost<TransactionalAdapterTypeOrm>({
    ...adapter.optionsFactory(dataSource),
    connectionName: undefined,
    enableTransactionProxy: false,
    defaultTxOptions: {},
    extraProviderTokens: [],
  });
}

export function createLocalUsageRepository(
  dataSource: DataSource,
  txHost: TransactionHost<TransactionalAdapterTypeOrm>,
): LocalUsageRepository {
  return new LocalUsageRepository(
    dataSource.getRepository(UsageRecord),
    dataSource.getRepository(UserRecord),
    dataSource.getRepository(ApiKeyRecord),
    new UsageMapper(),
    new UsageQueryMapper(),
    txHost,
  );
}

export async function createOrganization(
  dataSource: DataSource,
): Promise<UUID> {
  const id = randomUUID();
  await dataSource.getRepository(OrgRecord).insert({ id });
  return id;
}
