import { randomUUID } from 'node:crypto';
import type { APIRequestContext } from '@playwright/test';
import {
  RECORDINGS_CLOSED,
  RECORDINGS_OPEN,
  expectRecordingsInSidebar,
  recordingsAccess,
} from '../../src/assertions/recordings-access';
import { login } from '../../src/clients/api/auth.client';
import {
  createSuperAdminApiFor,
  requestPlatformFeatureFlagChange,
  requestPlatformFeatureFlags,
  setOrgFeatureFlag,
  setPlatformFeatureFlag,
} from '../../src/clients/api/feature-flags.client';
import { SettableFeatureFlag } from '../../src/clients/generated/ayunisCoreAPI.schemas';
import { createApiContext } from '../../src/factories/api-context.factory';
import { createOrg, type OrgContext } from '../../src/factories/org.factory';
import { createMemberSession } from '../../src/factories/user.factory';
import { expect, test } from '../../src/fixtures/test';
import { chooseFeatureFlagSetting } from '../../src/flows/feature-flags.flow';
import { loginAsSeededSuperAdmin } from '../../src/flows/super-admin.flow';

// A platform setting applies to every org of the backend that leaves the flag
// to the UI. This spec has its own Playwright project, run after the main
// suite, so the "disabled" specs on that backend never see it (see
// playwright.config.ts and .github/workflows/e2e-tests.yml). Its tests run
// one after another and each puts Recordings back to Default.
const flagsBaseUrl =
  process.env.E2E_RECORDINGS_DISABLED_BASE_URL ?? 'http://localhost:3003';
// Locally the dev frontend and backend listen on different ports.
const flagsApiUrl = process.env.E2E_RECORDINGS_DISABLED_API_URL ?? flagsBaseUrl;
const RECORDINGS = SettableFeatureFlag.recordingsEnabled;

test.use({ storageState: { cookies: [], origins: [] } });
test.describe.configure({ mode: 'default' });

const choosePlatformSetting = (
  page: Parameters<typeof chooseFeatureFlagSetting>[0],
  setting: 'default' | 'on' | 'off',
) =>
  chooseFeatureFlagSetting(
    page,
    RECORDINGS,
    setting,
    `/api/super-admin/feature-flags/${RECORDINGS}`,
  );

async function signedInOrg(
  name: string,
): Promise<{ org: OrgContext; api: APIRequestContext }> {
  const org = await createOrg(
    `platform-flags-${name}-${randomUUID().slice(0, 8)}`,
    test.info().outputPath(`platform-flags-${name}-org.json`),
  );
  const api = await createApiContext({ cookies: [], origins: [] });
  await login(api, org.admin.email, org.admin.password);
  return { org, api };
}

test('a super admin turns Recordings on for every org without its own setting, and Default turns it off again, without a restart', async ({
  browser,
  page,
  mail,
}) => {
  test.setTimeout(90_000);
  const superAdminApi = await createSuperAdminApiFor(flagsApiUrl);
  const org = await createOrg(
    `platform-flags-${randomUUID().slice(0, 8)}`,
    test.info().outputPath('platform-flags-org.json'),
  );
  const adminApi = await createApiContext({ cookies: [], origins: [] });
  await login(adminApi, org.admin.email, org.admin.password);
  const { api: memberApi } = await createMemberSession(
    adminApi,
    mail,
    `platform-flags-${randomUUID().slice(0, 8)}`,
  );
  const recordingsOfMember = () => recordingsAccess(memberApi, flagsApiUrl);
  try {
    await setPlatformFeatureFlag(superAdminApi, RECORDINGS, null);
    expect(await recordingsOfMember()).toEqual(RECORDINGS_CLOSED);
    await expectRecordingsInSidebar(
      browser,
      flagsBaseUrl,
      await memberApi.storageState(),
      false,
    );

    // Org admins and users can neither read nor change the platform setting.
    for (const api of [adminApi, memberApi]) {
      expect(
        (await requestPlatformFeatureFlags(api, flagsApiUrl)).status(),
      ).toBe(403);
      expect(
        (
          await requestPlatformFeatureFlagChange(
            api,
            RECORDINGS,
            true,
            flagsApiUrl,
          )
        ).status(),
      ).toBe(403);
    }

    await loginAsSeededSuperAdmin(
      page,
      `${flagsBaseUrl}/super-admin-settings/feature-flags`,
    );
    await expect(
      page.getByTestId('super-admin-nav-feature-flags'),
    ).toBeVisible();
    // That backend switches OParl off in server config and has no connector
    // encryption key, so both are locked off.
    for (const flag of [
      SettableFeatureFlag.oparlEnabled,
      SettableFeatureFlag.connectorsEnabled,
    ]) {
      await expect(
        page.getByTestId(`feature-flag-${flag}-locked`),
      ).toHaveAttribute('data-server-setting', 'off');
      await expect(page.getByTestId(`feature-flag-${flag}-select`)).toHaveCount(
        0,
      );
    }
    const recordingsRow = page.getByTestId(`feature-flag-${RECORDINGS}`);
    await expect(recordingsRow).toHaveAttribute('data-enabled', 'false');

    await choosePlatformSetting(page, 'on');

    await expect(recordingsRow).toHaveAttribute('data-enabled', 'true');
    expect(await recordingsOfMember()).toEqual(RECORDINGS_OPEN);
    await expectRecordingsInSidebar(
      browser,
      flagsBaseUrl,
      await memberApi.storageState(),
      true,
    );

    await choosePlatformSetting(page, 'default');

    await expect(recordingsRow).toHaveAttribute('data-enabled', 'false');
    expect(await recordingsOfMember()).toEqual(RECORDINGS_CLOSED);
    await expectRecordingsInSidebar(
      browser,
      flagsBaseUrl,
      await memberApi.storageState(),
      false,
    );

    // The main backend sets Recordings in server config, which locks it on.
    await page.goto('/super-admin-settings/feature-flags');
    await expect(
      page.getByTestId(`feature-flag-${RECORDINGS}-locked`),
    ).toHaveAttribute('data-server-setting', 'on');

    // An org admin is sent away from the page.
    const adminContext = await browser.newContext({
      storageState: await adminApi.storageState(),
    });
    try {
      const adminPage = await adminContext.newPage();
      await adminPage.goto(
        `${flagsBaseUrl}/super-admin-settings/feature-flags`,
      );
      await expect(adminPage).not.toHaveURL(/super-admin-settings/);
      await expect(
        adminPage.getByTestId('super-admin-nav-feature-flags'),
      ).toHaveCount(0);
    } finally {
      await adminContext.close();
    }
  } finally {
    await setPlatformFeatureFlag(superAdminApi, RECORDINGS, null);
    await superAdminApi.dispose();
    await memberApi.dispose();
    await adminApi.dispose();
  }
});

const featuresTab = (orgId: string) =>
  `${flagsBaseUrl}/super-admin-settings/orgs/${orgId}?tab=features`;

test('with the platform setting On, an org set to Off is the exception: its users lose Recordings while a new org gets it', async ({
  browser,
  page,
}) => {
  test.setTimeout(90_000);
  const superAdminApi = await createSuperAdminApiFor(flagsApiUrl);
  const orgs: { api: APIRequestContext }[] = [];
  try {
    const orgB = await signedInOrg('exception-b');
    orgs.push(orgB);
    await setPlatformFeatureFlag(superAdminApi, RECORDINGS, true);
    await setOrgFeatureFlag(superAdminApi, orgB.org.orgId, RECORDINGS, false);
    const orgC = await signedInOrg('exception-c');
    orgs.push(orgC);

    expect(await recordingsAccess(orgB.api, flagsApiUrl)).toEqual(
      RECORDINGS_CLOSED,
    );
    expect(await recordingsAccess(orgC.api, flagsApiUrl)).toEqual(
      RECORDINGS_OPEN,
    );
    await expectRecordingsInSidebar(
      browser,
      flagsBaseUrl,
      orgB.org.storageState,
      false,
    );
    await expectRecordingsInSidebar(
      browser,
      flagsBaseUrl,
      orgC.org.storageState,
      true,
    );

    // The Features tab names what decided it for each org.
    await loginAsSeededSuperAdmin(page, featuresTab(orgB.org.orgId));
    const recordingsRow = page.getByTestId(`feature-flag-${RECORDINGS}`);
    await expect(recordingsRow).toHaveAttribute('data-source', 'org');
    await expect(recordingsRow).toHaveAttribute('data-enabled', 'false');
    await page.goto(featuresTab(orgC.org.orgId));
    await expect(recordingsRow).toHaveAttribute('data-source', 'platform');
    await expect(recordingsRow).toHaveAttribute('data-enabled', 'true');
  } finally {
    await setPlatformFeatureFlag(superAdminApi, RECORDINGS, null);
    await superAdminApi.dispose();
    for (const { api } of orgs) await api.dispose();
  }
});

test('with the platform setting Off, only an org set to On gets Recordings', async ({
  browser,
}) => {
  test.setTimeout(90_000);
  const superAdminApi = await createSuperAdminApiFor(flagsApiUrl);
  const orgs: { api: APIRequestContext }[] = [];
  try {
    const orgA = await signedInOrg('inverse-a');
    orgs.push(orgA);
    await setPlatformFeatureFlag(superAdminApi, RECORDINGS, false);
    await setOrgFeatureFlag(superAdminApi, orgA.org.orgId, RECORDINGS, true);
    const orgC = await signedInOrg('inverse-c');
    orgs.push(orgC);

    expect(await recordingsAccess(orgA.api, flagsApiUrl)).toEqual(
      RECORDINGS_OPEN,
    );
    expect(await recordingsAccess(orgC.api, flagsApiUrl)).toEqual(
      RECORDINGS_CLOSED,
    );
    await expectRecordingsInSidebar(
      browser,
      flagsBaseUrl,
      orgA.org.storageState,
      true,
    );
    await expectRecordingsInSidebar(
      browser,
      flagsBaseUrl,
      orgC.org.storageState,
      false,
    );
  } finally {
    await setPlatformFeatureFlag(superAdminApi, RECORDINGS, null);
    await superAdminApi.dispose();
    for (const { api } of orgs) await api.dispose();
  }
});
