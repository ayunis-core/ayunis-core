import type { TransactionHost } from '@nestjs-cls/transactional';
import type { TransactionalAdapterTypeOrm } from '@nestjs-cls/transactional-adapter-typeorm';
import { randomUUID, type UUID } from 'crypto';
import { DataSource, EntitySchema } from 'typeorm';
import type { PostgresConnectionOptions } from 'typeorm/driver/postgres/PostgresConnectionOptions';
import 'src/config/env';
import { typeormConfigRaw } from 'src/config/typeorm.config';
import { CreateFeatureFlagTables1797110378346 } from 'src/db/migrations/1797110378346-CreateFeatureFlagTables';
import { OrgRecord } from 'src/iam/orgs/infrastructure/repositories/local/schema/org.record';
import { OrgFeatureFlagRecord } from 'src/iam/feature-flags/infrastructure/persistence/postgres/schema/org-feature-flag.record';
import { PlatformFeatureFlagRecord } from 'src/iam/feature-flags/infrastructure/persistence/postgres/schema/platform-feature-flag.record';

// The real migration creates the tables; these schemas only give the data
// source the records' metadata without loading the whole org entity graph.
const orgSchema = new EntitySchema<Pick<OrgRecord, 'id'>>({
  name: 'OrgRecord',
  target: OrgRecord,
  tableName: 'orgs',
  columns: { id: { type: 'varchar', primary: true } },
});

const platformFeatureFlagSchema = new EntitySchema<PlatformFeatureFlagRecord>({
  name: 'PlatformFeatureFlagRecord',
  target: PlatformFeatureFlagRecord,
  tableName: 'platform_feature_flags',
  columns: {
    flag: { type: 'varchar', primary: true },
    enabled: { type: 'boolean' },
  },
});

const orgFeatureFlagSchema = new EntitySchema<
  Omit<OrgFeatureFlagRecord, 'org'>
>({
  name: 'OrgFeatureFlagRecord',
  target: OrgFeatureFlagRecord,
  tableName: 'org_feature_flags',
  columns: {
    orgId: { type: 'varchar', primary: true },
    flag: { type: 'varchar', primary: true },
    enabled: { type: 'boolean' },
  },
});

export interface FeatureFlagTestDb {
  txHost: TransactionHost<TransactionalAdapterTypeOrm>;
  createOrg(): Promise<UUID>;
  deleteOrg(orgId: UUID): Promise<void>;
  setPlatformFlag(flag: string, enabled: boolean): Promise<void>;
  setOrgFlag(orgId: UUID, flag: string, enabled: boolean): Promise<void>;
  countOrgFlags(orgId: UUID): Promise<number>;
  /** Removes every setting and org. */
  clear(): Promise<void>;
  destroy(): Promise<void>;
}

/** A fresh schema with an `orgs` stand-in and the feature-flag migration applied. */
export async function createFeatureFlagTestDb(): Promise<FeatureFlagTestDb> {
  const schema = `feature_flags_${randomUUID().replaceAll('-', '')}`;
  const dataSource = new DataSource({
    ...(typeormConfigRaw as PostgresConnectionOptions),
    schema,
    entities: [orgSchema, platformFeatureFlagSchema, orgFeatureFlagSchema],
    migrations: [],
    migrationsRun: false,
    logging: false,
  });
  await dataSource.initialize();
  await migrate(dataSource, schema);

  return {
    txHost: {
      get tx() {
        return dataSource.manager;
      },
    } as TransactionHost<TransactionalAdapterTypeOrm>,
    ...rowHelpers(dataSource, schema),
    destroy: async () => {
      if (!dataSource.isInitialized) return;
      await dataSource.query(`DROP SCHEMA "${schema}" CASCADE`);
      await dataSource.destroy();
    },
  };
}

async function migrate(dataSource: DataSource, schema: string): Promise<void> {
  const setup = dataSource.createQueryRunner();
  try {
    await setup.createSchema(schema, true);
    await setup.query(`SET search_path TO "${schema}"`);
    await setup.query(`CREATE TABLE "orgs" ("id" varchar PRIMARY KEY)`);
    await new CreateFeatureFlagTables1797110378346().up(setup);
    await setup.query('SET search_path TO public');
  } finally {
    await setup.release();
  }
}

function rowHelpers(
  dataSource: DataSource,
  schema: string,
): Omit<FeatureFlagTestDb, 'txHost' | 'destroy'> {
  const table = (name: string) => `"${schema}"."${name}"`;
  return {
    createOrg: async () => {
      const id = randomUUID();
      await dataSource.query(
        `INSERT INTO ${table('orgs')} ("id") VALUES ($1)`,
        [id],
      );
      return id;
    },
    deleteOrg: async (orgId) => {
      await dataSource.query(`DELETE FROM ${table('orgs')} WHERE "id" = $1`, [
        orgId,
      ]);
    },
    setPlatformFlag: async (flag, enabled) => {
      await dataSource.query(
        `INSERT INTO ${table('platform_feature_flags')} ("flag", "enabled") VALUES ($1, $2)`,
        [flag, enabled],
      );
    },
    setOrgFlag: async (orgId, flag, enabled) => {
      await dataSource.query(
        `INSERT INTO ${table('org_feature_flags')} ("orgId", "flag", "enabled") VALUES ($1, $2, $3)`,
        [orgId, flag, enabled],
      );
    },
    countOrgFlags: async (orgId) => {
      const rows: { count: string }[] = await dataSource.query(
        `SELECT COUNT(*) AS "count" FROM ${table('org_feature_flags')} WHERE "orgId" = $1`,
        [orgId],
      );
      return Number(rows[0].count);
    },
    clear: async () => {
      await dataSource.query(
        `TRUNCATE ${table('org_feature_flags')}, ${table('platform_feature_flags')}, ${table('orgs')}`,
      );
    },
  };
}
