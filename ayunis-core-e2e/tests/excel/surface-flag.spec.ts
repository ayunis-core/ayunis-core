import { request } from "@playwright/test";
import type { APIRequestContext } from "@playwright/test";
import { login } from "../../src/clients/api/auth.client";
import { config } from "../../src/config";
import { requestFeatureToggles } from "../../src/clients/api/routines.client";
import {
  currentUserForAccessToken,
  handOffSessionToExcel,
  routeDenialWithBearer,
} from "../../src/clients/api/session-tokens.client";
import { expect, test } from "../../src/fixtures/test";

const disabledBaseUrl =
  process.env.E2E_EXCEL_DISABLED_BASE_URL ?? "http://localhost:3003";
const disabledApiUrl =
  process.env.E2E_EXCEL_DISABLED_API_URL ?? disabledBaseUrl;

async function expectSurfaceContract(
  api: APIRequestContext,
  excelEnabled: boolean,
): Promise<void> {
  // The toggles answer for the caller's org, so they need sign-in.
  expect((await api.get("/api/feature-toggles")).status()).toBe(401);

  expect(
    (
      await api.post("/api/auth/session/handoff", {
        data: { client: "excel" },
        headers: { Origin: config.baseURL },
      })
    ).status(),
  ).toBe(excelEnabled ? 401 : 404);

  expect(
    (await api.get("/api/office-addins/outlook/manifest.xml")).status(),
  ).toBe(200);
  expect(
    (await api.get("/api/office-addins/excel/manifest.xml")).status(),
  ).toBe(excelEnabled ? 200 : 404);
  expect(
    (
      await api.post("/api/auth/session/handoff", {
        data: { client: "outlook" },
        headers: { Origin: config.baseURL },
      })
    ).status(),
  ).toBe(401);
  expect((await api.post("/api/auth/logout", { data: {} })).status()).toBe(200);
}

test("the Excel surface follows its boot-time flag without affecting Outlook or session cleanup", async ({
  api,
  page,
}) => {
  const enabledApi = await request.newContext({
    baseURL: config.apiURL,
    storageState: { cookies: [], origins: [] },
  });
  await expectSurfaceContract(enabledApi, true);
  expect(await (await requestFeatureToggles(api)).json()).toMatchObject({
    excelAddinEnabled: true,
  });
  await page.goto("/admin-settings/integrations/office-add-ins");
  await expect(page.getByTestId("outlook-addin-section")).toBeVisible();
  await expect(page.getByTestId("excel-addin-section")).toBeVisible();

  const disabledApi = await request.newContext({
    baseURL: disabledApiUrl,
    storageState: { cookies: [], origins: [] },
  });
  try {
    await expectSurfaceContract(disabledApi, false);
    expect(
      await (await requestFeatureToggles(api, disabledApiUrl)).json(),
    ).toMatchObject({ excelAddinEnabled: false });
    await page.goto(
      `${disabledBaseUrl}/admin-settings/integrations/office-add-ins`,
    );
    await expect(page.getByTestId("outlook-addin-section")).toBeVisible();
    await expect(page.getByTestId("excel-addin-section")).toHaveCount(0);
  } finally {
    await enabledApi.dispose();
    await disabledApi.dispose();
  }
});

test("an Excel token retains shared session cleanup but loses Excel scopes on a disabled instance", async ({
  org,
}) => {
  const loginApi = await request.newContext({
    baseURL: config.apiURL,
    storageState: { cookies: [], origins: [] },
  });
  await login(loginApi, org.admin.email, org.admin.password);
  const pane = await handOffSessionToExcel(loginApi);
  await loginApi.dispose();

  expect(
    await currentUserForAccessToken(pane.accessToken, disabledApiUrl),
  ).toMatchObject({ scopes: ["session"] });
  expect(
    await routeDenialWithBearer(
      pane.accessToken,
      { method: "GET", path: "/threads" },
      disabledApiUrl,
    ),
  ).toEqual({ status: 403, code: "CLIENT_NOT_ALLOWED" });

  const disabledApi = await request.newContext({
    baseURL: disabledApiUrl,
    storageState: { cookies: [], origins: [] },
  });
  try {
    const logout = await disabledApi.post("/api/auth/logout", {
      data: { refreshToken: pane.refreshToken },
    });
    expect(logout.status()).toBe(200);
  } finally {
    await disabledApi.dispose();
  }
});
