import { getCurrentUser, login } from "../../src/clients/api/auth.client";
import {
  readModelDistribution,
  readProviderUsageChart,
  readSuperAdminCategoryUsage,
  requestSuperAdminCategoryUsage,
} from "../../src/clients/api/usage.client";
import { readUsageStats } from "../../src/clients/api/usage-visibility.client";
import { startThread } from "../../src/flows/chat.flow";
import { expect, test } from "../../src/fixtures/test";

test("super admin sees an organisation's credits by category next to models and providers; its org admin keeps models and providers but not categories", async ({
  page,
  api,
  publicApi,
  browser,
  org,
}) => {
  test.setTimeout(120_000);
  await login(publicApi, "admin@demo.local", "admin");
  const otherOrgId = (await getCurrentUser(publicApi)).orgId;
  await startThread(page, "Reply with a brief greeting.");
  await expect
    .poll(async () => (await readUsageStats(api)).totalRequests)
    .toBeGreaterThan(0);

  for (const orgId of [org.orgId, otherOrgId]) {
    expect((await requestSuperAdminCategoryUsage(api, orgId)).status()).toBe(
      403,
    );
  }
  const stats = await readUsageStats(api);
  expect(stats.topModels).toContain(
    `${org.defaultModel.name} (${org.defaultModel.provider})`,
  );
  // Mock inference reports no tokens, so the charts' data is empty; the
  // generated client throws unless the org-admin routes still answer.
  expect(Array.isArray((await readModelDistribution(api)).models)).toBe(true);
  expect(Array.isArray((await readProviderUsageChart(api)).timeSeries)).toBe(
    true,
  );

  const categoryUsage = await readSuperAdminCategoryUsage(publicApi, org.orgId);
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

  await page.goto("/admin-settings/usage");
  await expect(page.getByTestId("usage-aggregate-stats")).toBeVisible();
  await expect(page.getByTestId("usage-categories")).toHaveCount(0);

  const superContext = await browser.newContext({
    storageState: await publicApi.storageState(),
  });
  try {
    const superPage = await superContext.newPage();
    await superPage.goto(`/super-admin-settings/orgs/${org.orgId}`);
    await superPage.getByTestId("super-admin-org-usage-tab").click();
    await expect(superPage.getByTestId("usage-category-chat")).toBeVisible();
  } finally {
    await superContext.close();
  }
});
