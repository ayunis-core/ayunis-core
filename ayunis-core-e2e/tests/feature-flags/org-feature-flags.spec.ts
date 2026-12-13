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
  requestOrgFeatureFlagChange,
  requestOrgFeatureFlags,
  setOrgFeatureFlag,
} from '../../src/clients/api/feature-flags.client';
import {
  requestRecording,
  requestRecordingCreation,
  requestRecordings,
} from '../../src/clients/api/recordings.client';
import { requestFeatureToggles } from '../../src/clients/api/routines.client';
import { SettableFeatureFlag } from '../../src/clients/generated/ayunisCoreAPI.schemas';
import { createApiContext } from '../../src/factories/api-context.factory';
import { createOrg, type OrgContext } from '../../src/factories/org.factory';
import { createMemberSession } from '../../src/factories/user.factory';
import { expect, test } from '../../src/fixtures/test';
import { chooseFeatureFlagSetting } from '../../src/flows/feature-flags.flow';
import { loginAsSeededSuperAdmin } from '../../src/flows/super-admin.flow';
import { config } from '../../src/config';

// Same database and frontend build, served by the backend that leaves
// FEATURE_RECORDINGS_ENABLED and FEATURE_MEMORY_ENABLED unset, so the org
// settings decide, and sets FEATURE_OPARL_ENABLED=false (see
// .github/workflows/e2e-tests.yml). Each test changes only fresh orgs.
const flagsBaseUrl =
  process.env.E2E_RECORDINGS_DISABLED_BASE_URL ?? 'http://localhost:3003';
// Locally the dev frontend and backend listen on different ports.
const flagsApiUrl = process.env.E2E_RECORDINGS_DISABLED_API_URL ?? flagsBaseUrl;
const {
  recordingsEnabled: RECORDINGS,
  memoryEnabled: MEMORY,
  oparlEnabled: OPARL,
} = SettableFeatureFlag;

test.use({ storageState: { cookies: [], origins: [] } });

async function signedInOrg(
  name: string,
): Promise<{ org: OrgContext; api: APIRequestContext }> {
  const org = await createOrg(
    `org-flags-${name}-${randomUUID().slice(0, 8)}`,
    test.info().outputPath(`org-flags-${name}-org.json`),
  );
  const api = await createApiContext({ cookies: [], origins: [] });
  await login(api, org.admin.email, org.admin.password);
  return { org, api };
}

const featuresTab = (baseUrl: string, orgId: string) =>
  `${baseUrl}/super-admin-settings/orgs/${orgId}?tab=features`;

test('a super admin switches Recordings on for one org in its Features tab, which opens it to that org only, without a restart', async ({
  browser,
  page,
  mail,
}) => {
  test.setTimeout(120_000);
  const flagsSuperAdminApi = await createSuperAdminApiFor(flagsApiUrl);
  const mainSuperAdminApi = await createSuperAdminApiFor(config.apiURL);
  const orgA = await signedInOrg('a');
  const orgB = await signedInOrg('b');
  const { api: memberApi } = await createMemberSession(
    orgA.api,
    mail,
    `org-flags-${randomUUID().slice(0, 8)}`,
  );
  try {
    expect(await recordingsAccess(memberApi, flagsApiUrl)).toEqual(
      RECORDINGS_CLOSED,
    );
    expect(await recordingsAccess(orgB.api, flagsApiUrl)).toEqual(
      RECORDINGS_CLOSED,
    );

    // Org admins and users can neither read nor change org settings, of
    // their own org or of another.
    for (const api of [orgA.api, memberApi]) {
      for (const orgId of [orgA.org.orgId, orgB.org.orgId]) {
        expect(
          (await requestOrgFeatureFlags(api, orgId, flagsApiUrl)).status(),
        ).toBe(403);
        expect(
          (
            await requestOrgFeatureFlagChange(
              api,
              orgId,
              RECORDINGS,
              true,
              flagsApiUrl,
            )
          ).status(),
        ).toBe(403);
      }
    }
    expect(await recordingsAccess(memberApi, flagsApiUrl)).toEqual(
      RECORDINGS_CLOSED,
    );

    await loginAsSeededSuperAdmin(
      page,
      featuresTab(flagsBaseUrl, orgA.org.orgId),
    );
    const recordingsRow = page.getByTestId(`feature-flag-${RECORDINGS}`);
    await expect(recordingsRow).toHaveAttribute('data-source', 'default');
    await expect(recordingsRow).toHaveAttribute('data-enabled', 'false');
    // That backend switches OParl off in server config, which locks it.
    await expect(
      page.getByTestId(`feature-flag-${OPARL}-locked`),
    ).toHaveAttribute('data-server-setting', 'off');
    await expect(page.getByTestId(`feature-flag-${OPARL}-select`)).toHaveCount(
      0,
    );
    expect(
      (
        await requestOrgFeatureFlagChange(
          flagsSuperAdminApi,
          orgA.org.orgId,
          OPARL,
          true,
          flagsApiUrl,
        )
      ).status(),
    ).toBe(409);

    await chooseFeatureFlagSetting(
      page,
      RECORDINGS,
      'on',
      `/api/super-admin/orgs/${orgA.org.orgId}/feature-flags/${RECORDINGS}`,
    );

    await expect(recordingsRow).toHaveAttribute('data-source', 'org');
    await expect(recordingsRow).toHaveAttribute('data-enabled', 'true');
    expect(await recordingsAccess(memberApi, flagsApiUrl)).toEqual(
      RECORDINGS_OPEN,
    );
    expect(await recordingsAccess(orgB.api, flagsApiUrl)).toEqual(
      RECORDINGS_CLOSED,
    );
    await expectRecordingsInSidebar(
      browser,
      flagsBaseUrl,
      await memberApi.storageState(),
      true,
    );
    await expectRecordingsInSidebar(
      browser,
      flagsBaseUrl,
      orgB.org.storageState,
      false,
    );

    // The main backend sets Recordings in server config, which locks the org
    // setting on and refuses to save one.
    await page.goto(featuresTab('', orgA.org.orgId));
    await expect(
      page.getByTestId(`feature-flag-${RECORDINGS}-locked`),
    ).toHaveAttribute('data-server-setting', 'on');
    await expect(
      page.getByTestId(`feature-flag-${RECORDINGS}`),
    ).toHaveAttribute('data-source', 'server');
    expect(
      (
        await requestOrgFeatureFlagChange(
          mainSuperAdminApi,
          orgA.org.orgId,
          RECORDINGS,
          false,
        )
      ).status(),
    ).toBe(409);

    // An org admin is sent away from the org detail page and its tab.
    const adminContext = await browser.newContext({
      storageState: await orgA.api.storageState(),
    });
    try {
      const adminPage = await adminContext.newPage();
      await adminPage.goto(featuresTab(flagsBaseUrl, orgA.org.orgId));
      await expect(adminPage).not.toHaveURL(/super-admin-settings/);
      await expect(
        adminPage.getByTestId('super-admin-org-features-tab'),
      ).toHaveCount(0);
    } finally {
      await adminContext.close();
    }
  } finally {
    await flagsSuperAdminApi.dispose();
    await mainSuperAdminApi.dispose();
    await memberApi.dispose();
    await orgA.api.dispose();
    await orgB.api.dispose();
  }
});

test("switching Recordings off and on again for an org brings back that org's recordings unchanged", async () => {
  const superAdminApi = await createSuperAdminApiFor(flagsApiUrl);
  const { org, api } = await signedInOrg('data');
  try {
    await setOrgFeatureFlag(superAdminApi, org.orgId, RECORDINGS, true);
    const created = await requestRecordingCreation(
      api,
      { ownerType: 'personal', name: `Gemeinderat ${org.orgName}` },
      flagsApiUrl,
    );
    expect(created.status()).toBe(201);
    const recording = (await created.json()) as { id: string };

    await setOrgFeatureFlag(superAdminApi, org.orgId, RECORDINGS, false);

    expect((await requestRecordings(api, flagsApiUrl)).status()).toBe(404);
    expect(
      (await requestRecording(api, recording.id, flagsApiUrl)).status(),
    ).toBe(404);

    await setOrgFeatureFlag(superAdminApi, org.orgId, RECORDINGS, true);

    const restored = await requestRecording(api, recording.id, flagsApiUrl);
    expect(restored.status()).toBe(200);
    expect(await restored.json()).toEqual(recording);
  } finally {
    await superAdminApi.dispose();
    await api.dispose();
  }
});

test("the org detail page offers the models' memory options by the Memory flag of the org it shows, not the super admin's own", async ({
  page,
}) => {
  const superAdminApi = await createSuperAdminApiFor(flagsApiUrl);
  const withMemory = await signedInOrg('memory-on');
  const withoutMemory = await signedInOrg('memory-off');
  try {
    const ownToggles = (await (
      await requestFeatureToggles(superAdminApi, flagsApiUrl)
    ).json()) as { memoryEnabled: boolean };
    expect(ownToggles.memoryEnabled).toBe(false);
    await setOrgFeatureFlag(superAdminApi, withMemory.org.orgId, MEMORY, true);
    const modelsTab = (orgId: string) =>
      `${flagsBaseUrl}/super-admin-settings/orgs/${orgId}?tab=models`;
    const anonymousOnlyToggles = page.getByTestId(/-anonymous-only-toggle$/);
    const memoryToggles = page.getByTestId(/-memory-access-toggle$/);

    await loginAsSeededSuperAdmin(page, modelsTab(withMemory.org.orgId));
    await expect(anonymousOnlyToggles.first()).toBeVisible();
    await expect(memoryToggles.first()).toBeVisible();

    const flagsLoaded = page.waitForResponse(
      (response) =>
        new URL(response.url()).pathname ===
        `/api/super-admin/orgs/${withoutMemory.org.orgId}/feature-flags`,
    );
    await page.goto(modelsTab(withoutMemory.org.orgId));
    await flagsLoaded;
    await expect(anonymousOnlyToggles.first()).toBeVisible();
    await expect(memoryToggles).toHaveCount(0);
  } finally {
    await superAdminApi.dispose();
    await withMemory.api.dispose();
    await withoutMemory.api.dispose();
  }
});
