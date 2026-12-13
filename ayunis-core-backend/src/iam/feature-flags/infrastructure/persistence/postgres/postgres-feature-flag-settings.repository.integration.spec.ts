import { FeatureFlag } from 'src/config/feature-flag';
import { PostgresFeatureFlagSettingsRepository } from './postgres-feature-flag-settings.repository';
import {
  createFeatureFlagTestDb,
  type FeatureFlagTestDb,
} from './testing/feature-flag-db.fixtures';

describe('PostgresFeatureFlagSettingsRepository', () => {
  let db: FeatureFlagTestDb;
  let repository: PostgresFeatureFlagSettingsRepository;

  beforeAll(async () => {
    db = await createFeatureFlagTestDb();
    repository = new PostgresFeatureFlagSettingsRepository(db.txHost);
  }, 30_000);

  afterEach(async () => {
    await db.clear();
  });

  afterAll(async () => {
    await db?.destroy();
  }, 30_000);

  it("reads the platform settings and only the org's own settings", async () => {
    const orgA = await db.createOrg();
    const orgB = await db.createOrg();
    await db.setPlatformFlag(FeatureFlag.Memory, true);
    await db.setPlatformFlag(FeatureFlag.Oparl, false);
    await db.setOrgFlag(orgA, FeatureFlag.Recordings, true);
    await db.setOrgFlag(orgA, FeatureFlag.Memory, false);
    await db.setOrgFlag(orgB, FeatureFlag.Connectors, true);

    expect(await repository.findForOrg(orgA)).toEqual({
      platform: { memoryEnabled: true, oparlEnabled: false },
      org: { recordingsEnabled: true, memoryEnabled: false },
    });
    expect(await repository.findForOrg(orgB)).toEqual({
      platform: { memoryEnabled: true, oparlEnabled: false },
      org: { connectorsEnabled: true },
    });
  });

  it('reads nothing as set when no settings are saved', async () => {
    const orgId = await db.createOrg();

    expect(await repository.findForOrg(orgId)).toEqual({
      platform: {},
      org: {},
    });
  });

  it('ignores saved settings of flags that are not settable', async () => {
    const orgId = await db.createOrg();
    await db.setPlatformFlag(FeatureFlag.Voice, true);
    await db.setOrgFlag(orgId, 'retiredEnabled', true);

    expect(await repository.findForOrg(orgId)).toEqual({
      platform: {},
      org: {},
    });
  });

  it("deletes an org's settings with the org and keeps the platform settings", async () => {
    const orgId = await db.createOrg();
    await db.setPlatformFlag(FeatureFlag.Recordings, true);
    await db.setOrgFlag(orgId, FeatureFlag.Recordings, false);

    await db.deleteOrg(orgId);

    expect(await db.countOrgFlags(orgId)).toBe(0);
    expect(await repository.findForOrg(orgId)).toEqual({
      platform: { recordingsEnabled: true },
      org: {},
    });
  });

  it('saves, changes and removes a platform setting without touching the other flags or the org settings', async () => {
    const orgId = await db.createOrg();
    await db.setPlatformFlag(FeatureFlag.Memory, false);
    await db.setOrgFlag(orgId, FeatureFlag.Recordings, false);

    await repository.setPlatform(FeatureFlag.Recordings, true);
    expect(await repository.findPlatform()).toEqual({
      memoryEnabled: false,
      recordingsEnabled: true,
    });

    await repository.setPlatform(FeatureFlag.Recordings, false);
    expect(await repository.findPlatform()).toEqual({
      memoryEnabled: false,
      recordingsEnabled: false,
    });

    await repository.setPlatform(FeatureFlag.Recordings, null);
    await repository.setPlatform(FeatureFlag.Oparl, null);
    expect(await repository.findForOrg(orgId)).toEqual({
      platform: { memoryEnabled: false },
      org: { recordingsEnabled: false },
    });
  });

  it("saves, changes and removes one org's setting without touching other orgs or the platform", async () => {
    const orgA = await db.createOrg();
    const orgB = await db.createOrg();
    await db.setPlatformFlag(FeatureFlag.Recordings, false);
    await db.setOrgFlag(orgB, FeatureFlag.Recordings, false);

    expect(await repository.setOrg(orgA, FeatureFlag.Recordings, true)).toBe(
      true,
    );
    expect(await repository.findForOrg(orgA)).toEqual({
      platform: { recordingsEnabled: false },
      org: { recordingsEnabled: true },
    });

    expect(await repository.setOrg(orgA, FeatureFlag.Recordings, false)).toBe(
      true,
    );
    expect((await repository.findForOrg(orgA)).org).toEqual({
      recordingsEnabled: false,
    });

    expect(await repository.setOrg(orgA, FeatureFlag.Recordings, null)).toBe(
      true,
    );
    expect(await repository.setOrg(orgA, FeatureFlag.Memory, null)).toBe(true);
    expect(await repository.findForOrg(orgA)).toEqual({
      platform: { recordingsEnabled: false },
      org: {},
    });
    expect((await repository.findForOrg(orgB)).org).toEqual({
      recordingsEnabled: false,
    });
  });

  it('saves nothing for an org that does not exist', async () => {
    const orgId = await db.createOrg();
    await db.deleteOrg(orgId);

    expect(await repository.orgExists(orgId)).toBe(false);
    for (const enabled of [true, false, null]) {
      expect(
        await repository.setOrg(orgId, FeatureFlag.Recordings, enabled),
      ).toBe(false);
    }
    expect(await db.countOrgFlags(orgId)).toBe(0);
  });
});
