import type {
  APIRequestContext,
  Browser,
  BrowserContextOptions,
} from '@playwright/test';
import { requestRecordings } from '../clients/api/recordings.client';
import { requestFeatureToggles } from '../clients/api/routines.client';
import { expect } from '../fixtures/test';

export const RECORDINGS_CLOSED = { recordingsEnabled: false, recordings: 404 };
export const RECORDINGS_OPEN = { recordingsEnabled: true, recordings: 200 };

/** What the toggles say about Recordings for the signed-in user, and what the API answers. */
export async function recordingsAccess(
  api: APIRequestContext,
  apiURL: string,
): Promise<typeof RECORDINGS_OPEN> {
  const toggles = await requestFeatureToggles(api, apiURL);
  const { recordingsEnabled } = (await toggles.json()) as {
    recordingsEnabled: boolean;
  };
  return {
    recordingsEnabled,
    recordings: (await requestRecordings(api, apiURL)).status(),
  };
}

/** The recordings entry of the sidebar, once the toggles decided it. */
export async function expectRecordingsInSidebar(
  browser: Browser,
  baseUrl: string,
  storageState: BrowserContextOptions['storageState'],
  shown: boolean,
): Promise<void> {
  const context = await browser.newContext({ storageState });
  try {
    const page = await context.newPage();
    const toggles = page.waitForResponse(
      (response) => new URL(response.url()).pathname === '/api/feature-toggles',
    );
    await page.goto(`${baseUrl}/chat`);
    await toggles;
    await expect(page.getByTestId('sidebar-navigation-new-chat')).toBeVisible();
    await expect(page.getByTestId('sidebar-navigation-recordings')).toHaveCount(
      shown ? 1 : 0,
    );
  } finally {
    await context.close();
  }
}
