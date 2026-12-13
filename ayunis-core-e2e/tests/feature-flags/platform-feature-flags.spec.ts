import { randomUUID } from 'node:crypto';
import type { APIRequestContext, Browser, Page } from '@playwright/test';
import { login } from '../../src/clients/api/auth.client';
import {
  createSuperAdminApiFor,
  requestPlatformFeatureFlagChange,
  requestPlatformFeatureFlags,
  setPlatformFeatureFlag,
} from '../../src/clients/api/feature-flags.client';
import { requestRecordings } from '../../src/clients/api/recordings.client';
import { requestFeatureToggles } from '../../src/clients/api/routines.client';
import { SettableFeatureFlag } from '../../src/clients/generated/ayunisCoreAPI.schemas';
import { createApiContext } from '../../src/factories/api-context.factory';
import { createOrg } from '../../src/factories/org.factory';
import { createMemberSession } from '../../src/factories/user.factory';
import { expect, test } from '../../src/fixtures/test';
import { loginAsSeededSuperAdmin } from '../../src/flows/super-admin.flow';

// A platform setting applies to every org of the backend that leaves the flag
// to the UI. This spec has its own Playwright project, run after the main
// suite, so the "disabled" specs on that backend never see it (see
// playwright.config.ts and .github/workflows/e2e-tests.yml), and it puts
// Recordings back to Default.
const flagsBaseUrl =
  process.env.E2E_RECORDINGS_DISABLED_BASE_URL ?? 'http://localhost:3003';
// Locally the dev frontend and backend listen on different ports.
const flagsApiUrl =
  process.env.E2E_RECORDINGS_DISABLED_API_URL ?? flagsBaseUrl;
const RECORDINGS = SettableFeatureFlag.recordingsEnabled;

test.use({ storageState: { cookies: [], origins: [] } });

async function expectRecordingsInSidebar(
  browser: Browser,
  storageState: Awaited<ReturnType<APIRequestContext['storageState']>>,
  shown: boolean,
): Promise<void> {
  const context = await browser.newContext({ storageState });
  try {
    const page = await context.newPage();
    const toggles = page.waitForResponse(
      (response) =>
        new URL(response.url()).pathname === '/api/feature-toggles',
    );
    await page.goto(`${flagsBaseUrl}/chat`);
    await toggles;
    await expect(page.getByTestId('sidebar-navigation-new-chat')).toBeVisible();
    await expect(
      page.getByTestId('sidebar-navigation-recordings'),
    ).toHaveCount(shown ? 1 : 0);
  } finally {
    await context.close();
  }
}

async function choosePlatformSetting(
  page: Page,
  setting: 'default' | 'on' | 'off',
): Promise<void> {
  const saved = page.waitForResponse(
    (response) =>
      response.request().method() === 'PUT' &&
      new URL(response.url()).pathname ===
        `/api/super-admin/feature-flags/${RECORDINGS}`,
  );
  await page.getByTestId(`feature-flag-${RECORDINGS}-select`).click();
  await page.getByTestId(`feature-flag-option-${setting}`).click();
  expect((await saved).status()).toBe(204);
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
  const recordingsOfMember = async () => ({
    recordingsEnabled: (
      (await (await requestFeatureToggles(memberApi, flagsApiUrl)).json()) as {
        recordingsEnabled: boolean;
      }
    ).recordingsEnabled,
    recordings: (await requestRecordings(memberApi, flagsApiUrl)).status(),
  });
  try {
    await setPlatformFeatureFlag(superAdminApi, RECORDINGS, null);
    expect(await recordingsOfMember()).toEqual({
      recordingsEnabled: false,
      recordings: 404,
    });
    await expectRecordingsInSidebar(
      browser,
      await memberApi.storageState(),
      false,
    );

    // Org admins and users can neither read nor change the platform setting.
    for (const api of [adminApi, memberApi]) {
      expect((await requestPlatformFeatureFlags(api, flagsApiUrl)).status()).toBe(
        403,
      );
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
    await expect(page.getByTestId('super-admin-nav-feature-flags')).toBeVisible();
    // That backend switches OParl off in server config and has no connector
    // encryption key, so both are locked off.
    for (const flag of [
      SettableFeatureFlag.oparlEnabled,
      SettableFeatureFlag.connectorsEnabled,
    ]) {
      await expect(page.getByTestId(`feature-flag-${flag}-locked`)).toHaveAttribute(
        'data-server-setting',
        'off',
      );
      await expect(page.getByTestId(`feature-flag-${flag}-select`)).toHaveCount(0);
    }
    const recordingsRow = page.getByTestId(`feature-flag-${RECORDINGS}`);
    await expect(recordingsRow).toHaveAttribute('data-enabled', 'false');

    await choosePlatformSetting(page, 'on');

    await expect(recordingsRow).toHaveAttribute('data-enabled', 'true');
    expect(await recordingsOfMember()).toEqual({
      recordingsEnabled: true,
      recordings: 200,
    });
    await expectRecordingsInSidebar(
      browser,
      await memberApi.storageState(),
      true,
    );

    await choosePlatformSetting(page, 'default');

    await expect(recordingsRow).toHaveAttribute('data-enabled', 'false');
    expect(await recordingsOfMember()).toEqual({
      recordingsEnabled: false,
      recordings: 404,
    });
    await expectRecordingsInSidebar(
      browser,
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
      await adminPage.goto(`${flagsBaseUrl}/super-admin-settings/feature-flags`);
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
