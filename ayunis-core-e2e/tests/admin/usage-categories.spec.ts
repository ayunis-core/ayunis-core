import { login } from "../../src/clients/api/auth.client";
import {
  readCategoryUsage,
  readSuperAdminCategoryUsage,
  requestOrgModelUsage,
  requestSuperAdminUsage,
} from "../../src/clients/api/usage.client";
import { readUsageStats } from "../../src/clients/api/usage-visibility.client";
import { startThread } from "../../src/flows/chat.flow";
import { expect, test } from "../../src/fixtures/test";

test("org admin sees credits by category but no models or providers; super admin sees all three", async ({
  page,
  api,
  publicApi,
  browser,
  org,
}) => {
  test.setTimeout(120_000);
  await login(publicApi, "admin@demo.local", "admin");
  await startThread(page, "Reply with a brief greeting.");
  await expect
    .poll(async () => (await readUsageStats(api)).totalRequests)
    .toBeGreaterThan(0);

  const categoryUsage = await readCategoryUsage(api);
  const stats = await readUsageStats(api);
  expect(categoryUsage.categories.map(({ category }) => category)).toEqual([
    "chat",
    "recordings",
    "document_processing",
    "api",
  ]);
  expect(
    categoryUsage.categories.reduce((sum, { credits }) => sum + credits, 0),
  ).toBeCloseTo(stats.totalCredits, 6);
  expect(categoryUsage.timeSeries.length).toBeGreaterThan(0);

  for (const report of ["models", "providers/chart"] as const) {
    expect((await requestOrgModelUsage(api, report)).status()).toBe(404);
  }
  for (const report of ["categories", "models", "providers/chart"] as const) {
    expect(
      (await requestSuperAdminUsage(api, org.orgId, report)).status(),
    ).toBe(403);
  }
  expect(await readSuperAdminCategoryUsage(publicApi, org.orgId)).toEqual(
    categoryUsage,
  );
  for (const report of ["models", "providers/chart"] as const) {
    expect(
      (await requestSuperAdminUsage(publicApi, org.orgId, report)).status(),
    ).toBe(200);
  }

  await page.goto("/admin-settings/usage");
  await expect(page.getByTestId("usage-category-chat")).toBeVisible();
  await expect(page.getByTestId("usage-category-recordings")).toBeVisible();
  await expect(page.getByTestId("usage-model-breakdowns")).toHaveCount(0);

  const superContext = await browser.newContext({
    storageState: await publicApi.storageState(),
  });
  try {
    const superPage = await superContext.newPage();
    await superPage.goto(`/super-admin-settings/orgs/${org.orgId}`);
    await superPage.getByTestId("super-admin-org-usage-tab").click();
    await expect(superPage.getByTestId("usage-category-chat")).toBeVisible();
    await expect(superPage.getByTestId("usage-model-breakdowns")).toBeVisible();
  } finally {
    await superContext.close();
  }
});
