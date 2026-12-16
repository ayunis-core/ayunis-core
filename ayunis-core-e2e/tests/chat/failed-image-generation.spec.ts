import { randomUUID } from "node:crypto";
import type { APIRequestContext, Page } from "@playwright/test";
import {
  getAuthenticatedPrincipalId,
  login,
} from "../../src/clients/api/auth.client";
import {
  archiveLanguageCatalogModel,
  createLanguageCatalogModel,
  getCatalogModel,
  getConfiguredImageCandidates,
  permitLanguageModel,
} from "../../src/clients/api/models.client";
import { createEmptyThread } from "../../src/clients/api/threads.client";
import { addUserCost } from "../../src/clients/database.client";
import { createApiContext } from "../../src/factories/api-context.factory";
import { createOrg } from "../../src/factories/org.factory";
import { test, expect } from "../../src/fixtures/test";
import { editUploadedPhoto, generatedImage } from "../../src/flows/chat.flow";

// The default windows are 8 EUR in 5 hours and 25 EUR in 7 days: 9 EUR an
// hour ago reaches the short one.
const ABOVE_SHORT_WINDOW = { costEur: 9, hoursAgo: 1 };
const SHORT_WINDOW_NOTICE =
  /in den letzten Stunden sehr intensiv genutzt|very intensively in the last few hours/;
const FAIR_USE_REASON =
  /Sie haben Premium-Modelle zuletzt sehr intensiv genutzt|You have recently used premium models very intensively/;

// The worker's organization may have turned usage-based in an earlier test,
// and fair use never limits a usage-based organization.
test.use({ storageState: { cookies: [], origins: [] } });

/** The admin of a new trial organization, signed in on `page` too. */
async function createTrialAdmin(page: Page, key: string) {
  const org = await createOrg(key, test.info().outputPath(`${key}.json`));
  const api = await createApiContext({ cookies: [], origins: [] });
  await login(api, org.admin.email, org.admin.password);
  await page.context().addCookies((await api.storageState()).cookies);
  return { org, api, userId: await getAuthenticatedPrincipalId(api) };
}

async function loginSuperAdmin(): Promise<APIRequestContext> {
  const api = await createApiContext({ cookies: [], origins: [] });
  await login(api, "admin@demo.local", "admin");
  return api;
}

/** The `availableAt` of the run's fair-use notice, read from its stream. */
async function noticeAvailableAt(
  run: ReturnType<Page["waitForResponse"]>,
): Promise<string> {
  const events = (await (await run).text())
    .split("\n")
    .filter((line) => line.startsWith("data: "))
    .map((line) => JSON.parse(line.slice(6)) as Record<string, unknown>);
  const notices = events.filter((event) => event.type === "fair_use_notice");
  expect(notices).toHaveLength(1);
  return notices[0].availableAt as string;
}

/** The time of day the notice names, as the page formats it. */
function shownTime(page: Page, availableAt: string): Promise<string> {
  return page.evaluate(
    (iso) =>
      new Intl.DateTimeFormat(document.documentElement.lang, {
        timeStyle: "short",
      }).format(new Date(iso)),
    availableAt,
  );
}

test("shows an image generation refused by fair use as failed with its reason, live and after reload", async ({
  page,
}) => {
  const key = randomUUID().slice(0, 8);
  const { org, api, userId } = await createTrialAdmin(
    page,
    `failed-image-${key}`,
  );
  const superAdmin = await loginSuperAdmin();
  // A free chat model is never refused, so the run reaches generate_image.
  const freeModel = await createLanguageCatalogModel(superAdmin, {
    name: `e2e-free-vision-${key}`,
    displayName: `E2E Free Vision ${key}`,
    canUseTools: true,
    canVision: true,
  });
  const failedCard = page.getByTestId("generate-image-failed");
  const imageStep = page
    .getByTestId("agent-run-tool-step")
    .and(page.locator('[data-tool-name="generate_image"]'));
  try {
    const imageModel = (await getConfiguredImageCandidates(api))[0];
    expect(imageModel).toBeDefined();
    const imageCatalog = await getCatalogModel(superAdmin, imageModel.modelId);
    expect(imageCatalog.inputTokenCost ?? 0).toBeGreaterThan(0);
    const { id: permittedId } = await permitLanguageModel(api, freeModel.id);
    const thread = await createEmptyThread(api, permittedId);
    await addUserCost({
      userId,
      orgId: org.orgId,
      ...ABOVE_SHORT_WINDOW,
    });

    const run = page.waitForResponse(
      (response) =>
        response.request().method() === "POST" &&
        new URL(response.url()).pathname === "/api/runs/send-message",
    );
    await editUploadedPhoto(page, api, `/chats/${thread.id}`);

    // Read while it shows: the toast closes on its own.
    const notice = page
      .locator('[data-sonner-toast][data-type="info"]')
      .filter({ hasText: SHORT_WINDOW_NOTICE });
    await expect(notice).toBeVisible();
    const noticeText = await notice.textContent();
    await expect(failedCard).toBeVisible();
    await expect(failedCard).toContainText(FAIR_USE_REASON);
    await expect(imageStep).toHaveAttribute("data-status", "failed");
    await expect(generatedImage(page)).toHaveCount(0);
    expect(noticeText).toContain(
      await shownTime(page, await noticeAvailableAt(run)),
    );

    await page.reload();
    await expect(failedCard).toBeVisible();
    await expect(failedCard).toContainText(FAIR_USE_REASON);
    await expect(imageStep).toHaveAttribute("data-status", "failed");
    await expect(generatedImage(page)).toHaveCount(0);
  } finally {
    await archiveLanguageCatalogModel(superAdmin, freeModel);
    await superAdmin.dispose();
    await api.dispose();
  }
});
