import { TransactionHost } from '@nestjs-cls/transactional';
import { TransactionalAdapterTypeOrm } from '@nestjs-cls/transactional-adapter-typeorm';
import { randomUUID } from 'crypto';
import { DataSource, EntitySchema } from 'typeorm';
import type { PostgresConnectionOptions } from 'typeorm/driver/postgres/PostgresConnectionOptions';
import 'src/config/env';
import { typeormConfigRaw } from 'src/config/typeorm.config';
import { CreditRateRecord } from 'src/iam/credit-rates/infrastructure/persistence/local/schema/credit-rate.record';
import { OrgCreditRateRecord } from 'src/iam/credit-rates/infrastructure/persistence/local/schema/org-credit-rate.record';
import { OrgRecord } from 'src/iam/orgs/infrastructure/repositories/local/schema/org.record';

// The real records extend BaseRecord, whose UUID-typed id has no design type
// under ts-jest, so the tables are declared as entity schemas with the
// records' constraints. Keep them in sync with the records.
const timestamps = {
  createdAt: { type: 'timestamp', createDate: true },
  updatedAt: { type: 'timestamp', updateDate: true },
} as const;

const orgSchema = new EntitySchema<Pick<OrgRecord, 'id' | 'name'>>({
  name: 'OrgRecord',
  target: OrgRecord,
  tableName: 'orgs',
  columns: {
    id: { type: 'varchar', primary: true },
    name: { type: 'varchar' },
  },
});

const creditRateSchema = new EntitySchema<CreditRateRecord>({
  name: 'CreditRateRecord',
  target: CreditRateRecord,
  tableName: 'credit_rates',
  columns: {
    id: { type: 'varchar', primary: true },
    ...timestamps,
    name: { type: 'varchar', length: 100 },
    creditsPerEuro: {
      type: 'decimal',
      precision: 16,
      scale: 2,
      transformer: { to: (value: number) => value, from: Number },
    },
    isDefault: { type: 'boolean', default: false },
  },
  uniques: [{ columns: ['name'] }],
  checks: [{ expression: '"creditsPerEuro" > 0' }],
  indices: [{ columns: ['isDefault'], unique: true, where: '"isDefault"' }],
});

const orgCreditRateSchema = new EntitySchema<OrgCreditRateRecord>({
  name: 'OrgCreditRateRecord',
  target: OrgCreditRateRecord,
  tableName: 'org_credit_rates',
  columns: {
    orgId: { type: 'varchar', primary: true },
    creditRateId: { type: 'varchar' },
  },
  relations: {
    org: {
      type: 'many-to-one',
      target: 'OrgRecord',
      joinColumn: { name: 'orgId' },
      onDelete: 'CASCADE',
    },
    creditRate: {
      type: 'many-to-one',
      target: 'CreditRateRecord',
      joinColumn: { name: 'creditRateId' },
      nullable: false,
      onDelete: 'RESTRICT',
    },
  },
});

export interface CreditRateTestDb {
  dataSource: DataSource;
  txHost: TransactionHost<TransactionalAdapterTypeOrm>;
  /** Removes every row, the assignments first. */
  clear(): Promise<void>;
  destroy(): Promise<void>;
}

/** A data source on a fresh schema holding the credit-rate tables and orgs. */
export async function createCreditRateTestDb(): Promise<CreditRateTestDb> {
  const schemaName = `credit_rates_${randomUUID().replaceAll('-', '')}`;
  const dataSource = new DataSource({
    ...(typeormConfigRaw as PostgresConnectionOptions),
    schema: schemaName,
    entities: [orgSchema, creditRateSchema, orgCreditRateSchema],
    migrations: [],
    migrationsRun: false,
    logging: false,
  });
  await dataSource.initialize();
  const queryRunner = dataSource.createQueryRunner();
  await queryRunner.createSchema(schemaName, true);
  await queryRunner.release();
  await dataSource.synchronize();

  const adapter = new TransactionalAdapterTypeOrm({
    dataSourceToken: DataSource,
  });
  const txHost = new TransactionHost<TransactionalAdapterTypeOrm>({
    ...adapter.optionsFactory(dataSource),
    connectionName: undefined,
    enableTransactionProxy: false,
    defaultTxOptions: {},
    extraProviderTokens: [],
  });

  return {
    dataSource,
    txHost,
    clear: async () => {
      await dataSource.query(
        `TRUNCATE "${schemaName}"."org_credit_rates", "${schemaName}"."credit_rates", "${schemaName}"."orgs"`,
      );
    },
    destroy: async () => {
      if (!dataSource.isInitialized) return;
      const dropRunner = dataSource.createQueryRunner();
      await dropRunner.dropSchema(schemaName, true, true);
      await dropRunner.release();
      await dataSource.destroy();
    },
  };
}
