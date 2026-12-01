import { request } from "@playwright/test";
import { expect, test } from "../../src/fixtures/test";

const disabledUrl =
  process.env.E2E_WORD_DISABLED_API_URL ?? "http://localhost:3003";

test("disabling Word hides its pane and web sign-in routes while Outlook stays available", async ({
  publicApi,
}) => {
  const disabled = await request.newContext({ baseURL: disabledUrl });
  try {
    for (const path of [
      "/word/taskpane.html",
      "/word/dialog.html?client=word",
      "/word/login?client=word",
      "/word/handoff?client=word",
    ]) {
      expect((await publicApi.get(path)).status(), path).toBe(200);
      expect((await disabled.get(path)).status(), path).toBe(404);
    }
    expect((await disabled.get("/outlook/taskpane.html")).status()).toBe(200);
  } finally {
    await disabled.dispose();
  }
});
