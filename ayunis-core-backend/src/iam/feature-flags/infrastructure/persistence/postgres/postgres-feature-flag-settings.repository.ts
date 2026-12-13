import { TransactionHost } from '@nestjs-cls/transactional';
import { TransactionalAdapterTypeOrm } from '@nestjs-cls/transactional-adapter-typeorm';
import { Injectable } from '@nestjs/common';
import type { UUID } from 'crypto';
import type { EntityManager, EntityTarget, ObjectLiteral } from 'typeorm';
import { FeatureFlagSettingsRepository } from 'src/iam/feature-flags/application/ports/feature-flag-settings.repository.port';
import type {
  FeatureFlagSettings,
  FeatureFlagSettingValues,
} from 'src/iam/feature-flags/domain/feature-flag-settings';
import {
  isSettableFeatureFlag,
  type SettableFeatureFlag,
} from 'src/iam/feature-flags/domain/settable-feature-flag';
import { OrgRecord } from 'src/iam/orgs/infrastructure/repositories/local/schema/org.record';
import { OrgFeatureFlagRecord } from './schema/org-feature-flag.record';
import { PlatformFeatureFlagRecord } from './schema/platform-feature-flag.record';

interface SettingRow {
  level: keyof FeatureFlagSettings;
  flag: string;
  enabled: boolean;
}

@Injectable()
export class PostgresFeatureFlagSettingsRepository extends FeatureFlagSettingsRepository {
  constructor(
    private readonly txHost: TransactionHost<TransactionalAdapterTypeOrm>,
  ) {
    super();
  }

  async findForOrg(orgId: UUID): Promise<FeatureFlagSettings> {
    const manager = this.txHost.tx;
    const rows: SettingRow[] = await manager.query(
      `SELECT 'platform' AS "level", "flag", "enabled"
       FROM ${tablePath(manager, PlatformFeatureFlagRecord)}
       UNION ALL
       SELECT 'org' AS "level", "flag", "enabled"
       FROM ${tablePath(manager, OrgFeatureFlagRecord)}
       WHERE "orgId" = $1`,
      [orgId],
    );
    const settings: FeatureFlagSettings = { platform: {}, org: {} };
    for (const { level, flag, enabled } of rows) {
      // A row of a flag that is no longer settable has no effect.
      if (isSettableFeatureFlag(flag)) settings[level][flag] = enabled;
    }
    return settings;
  }

  async findPlatform(): Promise<FeatureFlagSettingValues> {
    const records = await this.txHost.tx.find(PlatformFeatureFlagRecord);
    const settings: FeatureFlagSettingValues = {};
    for (const { flag, enabled } of records) {
      if (isSettableFeatureFlag(flag)) settings[flag] = enabled;
    }
    return settings;
  }

  async setPlatform(
    flag: SettableFeatureFlag,
    enabled: boolean | null,
  ): Promise<void> {
    const manager = this.txHost.tx;
    if (enabled === null) {
      await manager.delete(PlatformFeatureFlagRecord, { flag });
      return;
    }
    await manager.upsert(PlatformFeatureFlagRecord, { flag, enabled }, [
      'flag',
    ]);
  }

  // Reads `orgs` through its record rather than importing OrgsModule, which
  // depends on this module through PlatformConfigModule.
  async orgExists(orgId: UUID): Promise<boolean> {
    return await this.txHost.tx
      .getRepository(OrgRecord)
      .exists({ where: { id: orgId } });
  }

  async setOrg(
    orgId: UUID,
    flag: SettableFeatureFlag,
    enabled: boolean | null,
  ): Promise<boolean> {
    const manager = this.txHost.tx;
    if (enabled === null) {
      const { affected } = await manager.delete(OrgFeatureFlagRecord, {
        orgId,
        flag,
      });
      return (affected ?? 0) > 0 || (await this.orgExists(orgId));
    }
    const rows: unknown[] = await manager.query(
      `INSERT INTO ${tablePath(manager, OrgFeatureFlagRecord)} ("orgId", "flag", "enabled")
       SELECT "id", $2::varchar, $3::boolean
       FROM ${tablePath(manager, OrgRecord)} WHERE "id" = $1
       ON CONFLICT ("orgId", "flag") DO UPDATE SET "enabled" = EXCLUDED."enabled"
       RETURNING "flag"`,
      [orgId, flag, enabled],
    );
    return rows.length > 0;
  }
}

function tablePath(
  manager: EntityManager,
  record: EntityTarget<ObjectLiteral>,
): string {
  const { schema, tableName } = manager.connection.getMetadata(record);
  const { driver } = manager.connection;
  return [schema, tableName]
    .filter((part): part is string => Boolean(part))
    .map((part) => driver.escape(part))
    .join('.');
}
