import { randomUUID } from 'node:crypto';
import type { Browser } from '@playwright/test';
import { login } from '../../src/clients/api/auth.client';
import { requestRecordings } from '../../src/clients/api/recordings.client';
import { requestFeatureToggles } from '../../src/clients/api/routines.client';
import { setOrgFeatureFlag } from '../../src/clients/database.client';
import { createApiContext } from '../../src/factories/api-context.factory';
import { createOrg } from '../../src/factories/org.factory';
import { expect, test } from '../../src/fixtures/test';

// Same database and frontend build, served by the backend that leaves
// FEATURE_RECORDINGS_ENABLED unset, so the org settings decide (see
// .github/workflows/e2e-tests.yml).
const flagsBaseUrl =
  process.env.E2E_RECORDINGS_DISABLED_BASE_URL ?? 'http://localhost:3003';
// Locally the dev frontend and backend listen on different ports.
const flagsApiUrl =
  process.env.E2E_RECORDINGS_DISABLED_API_URL ?? flagsBaseUrl;

async function signedInOrg(name: string) {
  const org = await createOrg(
    `flags-${name}-${randomUUID().slice(0, 8)}`,
    test.info().outputPath(`flags-${name}-org.json`),
  );
  const api = await createApiContext({ cookies: [], origins: [] });
  await login(api, org.admin.email, org.admin.password);
  return { org, api };
}

async function recordingsAccess(org: Awaited<ReturnType<typeof signedInOrg>>) {
  const toggles = await requestFeatureToggles(org.api, flagsApiUrl);
  const { recordingsEnabled } = (await toggles.json()) as {
    recordingsEnabled: boolean;
  };
  return {
    recordingsEnabled,
    recordings: (await requestRecordings(org.api, flagsApiUrl)).status(),
  };
}

/** The recordings entry of the sidebar, once the toggles decided it. */
async function expectRecordingsInSidebar(
  browser: Browser,
  storageState: string,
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

test('Recordings switched on for one org opens it to that org only, without a restart', async ({
  browser,
}) => {
  const orgA = await signedInOrg('a');
  const orgB = await signedInOrg('b');
  try {
    const closed = { recordingsEnabled: false, recordings: 404 };
    expect(await recordingsAccess(orgA)).toEqual(closed);

    await setOrgFeatureFlag(orgA.org.orgId, 'recordingsEnabled', true);

    expect(await recordingsAccess(orgA)).toEqual({
      recordingsEnabled: true,
      recordings: 200,
    });
    expect(await recordingsAccess(orgB)).toEqual(closed);
    await expectRecordingsInSidebar(browser, orgA.org.storageState, true);
    await expectRecordingsInSidebar(browser, orgB.org.storageState, false);
  } finally {
    await orgA.api.dispose();
    await orgB.api.dispose();
  }
});
