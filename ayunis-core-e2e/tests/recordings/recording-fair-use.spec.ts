import type { APIRequestContext, Browser } from "@playwright/test";
import { login, markWelcomeVideoSeen } from "../../src/clients/api/auth.client";
import {
  getRecordingFairUseLimit,
  setRecordingFairUseLimit,
} from "../../src/clients/api/platform-config.client";
import { requestFeatureToggles } from "../../src/clients/api/routines.client";
import { createApiContext } from "../../src/factories/api-context.factory";
import { test, expect } from "../../src/fixtures/test";

// The recording limit is platform-wide and restored after the change.
test.describe.configure({ mode: "serial" });

const DEFAULT_LIMIT = 5;
// Same database, served by a backend where server config leaves recordings
// unset (see .github/workflows/e2e-tests.yml).
const unsetBaseUrl =
  process.env.E2E_RECORDINGS_DISABLED_BASE_URL ?? "http://localhost:3003";
const unsetApiUrl = process.env.E2E_RECORDINGS_DISABLED_API_URL ?? unsetBaseUrl;

async function loginSuperAdmin(): Promise<APIRequestContext> {
  const api = await createApiContext({ cookies: [], origins: [] });
  await login(api, "admin@demo.local", "admin");
  await markWelcomeVideoSeen(api);
  return api;
}

async function openAs(browser: Browser, api: APIRequestContext) {
  const context = await browser.newContext({
    storageState: await api.storageState(),
  });
  return { context, page: await context.newPage() };
}

test("a super admin whose organization has recordings off sets the limit on a backend where server config leaves recordings unset", async ({
  browser,
}) => {
  const superAdmin = await loginSuperAdmin();
  const { context, page } = await openAs(browser, superAdmin);
  try {
    expect(
      await (await requestFeatureToggles(superAdmin, unsetApiUrl)).json(),
    ).toMatchObject({ recordingsEnabled: false });

    await page.goto(`${unsetBaseUrl}/super-admin-settings/platform-config`);
    await page
      .getByTestId("recording-fair-use-limit")
      .fill(String(DEFAULT_LIMIT + 1));
    const saved = page.waitForResponse(
      (response) =>
        response.request().method() === "PUT" &&
        new URL(response.url()).pathname ===
          "/api/super-admin/platform-config/recording-fair-use-limit",
    );
    await page.getByTestId("recording-fair-use-save").click();
    expect((await saved).status()).toBe(204);
    expect(await getRecordingFairUseLimit(superAdmin)).toMatchObject({
      limit: DEFAULT_LIMIT + 1,
    });
  } finally {
    await setRecordingFairUseLimit(superAdmin, DEFAULT_LIMIT);
    await context.close();
    await superAdmin.dispose();
  }
});
