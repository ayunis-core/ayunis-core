import type { BrowserContext, Page } from "@playwright/test";
import { refreshWithBodyToken } from "../../src/clients/api/session-tokens.client";
import { stubOfficeHost } from "../../src/clients/office-host-stub";
import { createUser } from "../../src/factories/user.factory";
import { expect, test } from "../../src/fixtures/test";
import { sendMessage } from "../../src/flows/chat.flow";
import {
  answerOfficeDialog,
  officeDialogMessage,
  requestedOfficeDialogUrl,
  submitOfficeDialogPasswordLogin,
} from "../../src/flows/office-addin.flow";

const taskpanePath = "/word/taskpane.html";
const refreshTokenKey = "ayunis.word.refreshToken";

test.use({
  storageState: { cookies: [], origins: [] },
  viewport: { width: 360, height: 720 },
});

async function signIn(
  pane: Page,
  dialog: BrowserContext,
  account: Readonly<{ email: string; password: string }>,
  switchAccount = false,
) {
  await pane
    .getByTestId(
      switchAccount ? "word-pane-switch-account" : "word-pane-sign-in",
    )
    .click();
  const url = new URL(await requestedOfficeDialogUrl(pane));
  expect(url.pathname).toBe("/word/login");
  expect(url.searchParams.get("client")).toBe("word");
  expect(url.searchParams.get("prompt")).toBe(switchAccount ? "login" : null);

  const page = await dialog.newPage();
  try {
    await page.goto(url.href);
    await submitOfficeDialogPasswordLogin(
      page,
      account.email,
      account.password,
    );
    await answerOfficeDialog(
      pane,
      await officeDialogMessage(page, /\/word\/dialog\.html/),
    );
  } finally {
    await page.close();
  }
  await expect(pane.getByTestId("word-pane-signed-in")).toBeVisible();
}

function storedRefreshToken(page: Page) {
  return page.evaluate((key) => localStorage.getItem(key), refreshTokenKey);
}

async function requireStoredRefreshToken(page: Page) {
  const token = await storedRefreshToken(page);
  if (!token) throw new Error("The Word session has no stored refresh token");
  return token;
}

test("Word signs in through its dialog, restores chat, and keeps the next account separate", async ({
  api,
  browser,
  mail,
  org,
  page,
  publicApi,
}) => {
  const other = await createUser(api, mail, `word-pane-${Date.now()}`);
  const optionalRequests: string[] = [];
  page.on("request", (request) => {
    const { pathname } = new URL(request.url());
    if (
      /^\/api\/(workspaces|skills|notifications|release-notes)(\/|$)/.test(
        pathname,
      )
    ) {
      optionalRequests.push(pathname);
    }
  });
  await stubOfficeHost(page, { host: "Word" });
  await page.goto(taskpanePath);
  await expect(page.getByTestId("word-pane-signed-out")).toBeVisible();
  const dialog = await browser.newContext();
  try {
    await stubOfficeHost(dialog, { host: "Word" });
    await signIn(page, dialog, org.admin);
    await expect(page.getByTestId("new-chat-workspace-picker")).toHaveCount(0);
    await expect(page.getByTestId("new-chat-unread-notifications")).toHaveCount(
      0,
    );
    await sendMessage(page, "Draft a short letter");
    await expect(page.getByTestId("assistant-message").last()).toContainText(
      `${org.defaultModel.provider}::${org.defaultModel.name}`,
    );
    const firstToken = await requireStoredRefreshToken(page);

    await page.reload();
    await expect(page.getByTestId("word-pane-signed-in")).toBeVisible();
    const refreshedToken = await requireStoredRefreshToken(page);
    expect(refreshedToken !== firstToken).toBe(true);
    await page.getByRole("button", { name: "History", exact: true }).click();
    await page.getByTestId("chat-card").first().click();
    await expect(page.getByTestId("assistant-message").last()).toBeVisible();

    await page
      .getByRole("banner")
      .getByRole("button", { name: "New chat", exact: true })
      .click();
    await page.getByTestId("input").fill("Draft from the first account");
    await page.getByRole("button", { name: "Sign out", exact: true }).click();
    await expect(page.getByTestId("word-pane-signed-out")).toBeVisible();
    expect(await storedRefreshToken(page)).toBeNull();
    expect(
      (await refreshWithBodyToken(publicApi, refreshedToken)).status(),
    ).toBe(401);

    await signIn(page, dialog, other, true);
    await expect(page.getByTestId("input")).toHaveValue("");
    await page.getByRole("button", { name: "History", exact: true }).click();
    await expect(page.getByTestId("chat-card")).toHaveCount(0);
    expect(optionalRequests).toEqual([]);
  } finally {
    await dialog.close();
  }
});

test("unsupported Word stops before restoring a stored session", async ({
  page,
}) => {
  await stubOfficeHost(page, { host: "Word", wordApiSupported: false });
  await page.addInitScript((key) => {
    localStorage.setItem(key, "stored-word-session");
  }, refreshTokenKey);
  const apiRequests: string[] = [];
  page.on("request", (request) => {
    if (new URL(request.url()).pathname.startsWith("/api/")) {
      apiRequests.push(request.url());
    }
  });

  await page.goto(taskpanePath);
  await expect(page.getByTestId("word-host-error")).toBeVisible();
  await expect(page.getByTestId("word-pane-signed-out")).toHaveCount(0);
  await expect(page.getByTestId("word-pane-signed-in")).toHaveCount(0);
  expect(await storedRefreshToken(page)).toBe("stored-word-session");
  expect(apiRequests).toEqual([]);
});
