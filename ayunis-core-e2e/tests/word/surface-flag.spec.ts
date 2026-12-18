import { request } from "@playwright/test";
import type { APIRequestContext } from "@playwright/test";
import { login } from "../../src/clients/api/auth.client";
import { config } from "../../src/config";
import { requestFeatureToggles } from "../../src/clients/api/routines.client";
import {
  currentUserForAccessToken,
  handOffSession,
  routeDenialWithBearer,
} from "../../src/clients/api/session-tokens.client";
import { expect, test } from "../../src/fixtures/test";

const disabledApiUrl =
  process.env.E2E_WORD_DISABLED_API_URL ?? "http://localhost:3003";

async function handoffStatus(
  api: APIRequestContext,
  client: "outlook" | "word",
): Promise<number> {
  const response = await api.post("/api/auth/session/handoff", {
    data: { client },
    headers: { Origin: config.baseURL },
  });
  return response.status();
}

// Without a dialog session an enabled surface answers 401, a disabled one 404.
test("the Word surface follows its boot-time flag without affecting Outlook or session cleanup", async ({
  api: signedInApi,
}) => {
  for (const [baseURL, wordEnabled] of [
    [config.apiURL, true],
    [disabledApiUrl, false],
  ] as const) {
    const api = await request.newContext({
      baseURL,
      storageState: { cookies: [], origins: [] },
    });
    try {
      // The toggles answer for the caller's org, so they need sign-in.
      expect((await api.get("/api/feature-toggles")).status()).toBe(401);
      expect(
        await (await requestFeatureToggles(signedInApi, baseURL)).json(),
      ).toMatchObject({ wordAddinEnabled: wordEnabled });
      expect(await handoffStatus(api, "word")).toBe(wordEnabled ? 401 : 404);
      expect(await handoffStatus(api, "outlook")).toBe(401);
      expect((await api.post("/api/auth/logout", { data: {} })).status()).toBe(
        200,
      );
    } finally {
      await api.dispose();
    }
  }
});

test("a Word token retains shared session cleanup but loses Word scopes on a disabled instance", async ({
  org,
}) => {
  const loginApi = await request.newContext({
    baseURL: config.apiURL,
    storageState: { cookies: [], origins: [] },
  });
  await login(loginApi, org.admin.email, org.admin.password);
  const pane = await handOffSession(loginApi, "word");
  await loginApi.dispose();

  expect(
    await routeDenialWithBearer(pane.accessToken, {
      method: "GET",
      path: "/api-keys",
    }),
  ).toEqual({ status: 403, code: "CLIENT_NOT_ALLOWED" });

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
