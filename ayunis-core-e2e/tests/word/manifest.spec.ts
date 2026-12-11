import { readFile } from "node:fs/promises";
import { config } from "../../src/config";
import { expect, test } from "../../src/fixtures/test";

const integrationsPath = "/admin-settings/integrations/office-add-ins";
const manifestPath = "/api/office-addins/word/manifest.xml";
const disabledUrl =
  process.env.E2E_WORD_DISABLED_API_URL ?? "http://localhost:3003";

test("admins can download the enabled Word manifest and its launch assets resolve", async ({
  page,
  publicApi,
}) => {
  await page.goto(integrationsPath);
  await expect(page.getByTestId("outlook-addin-section")).toBeVisible();
  await expect(page.getByTestId("excel-addin-section")).toBeVisible();
  const word = page.getByTestId("word-addin-section");
  await expect(word).toBeVisible();
  const downloadLink = word.getByTestId("word-addin-download-manifest");
  await expect(downloadLink).toHaveAttribute(
    "href",
    new URL(manifestPath, config.apiURL).href,
  );
  const [download] = await Promise.all([
    page.waitForEvent("download"),
    downloadLink.click(),
  ]);
  expect(download.suggestedFilename()).toBe("ayunis-word-manifest.xml");
  const response = await publicApi.get(manifestPath);
  expect(response.status()).toBe(200);
  expect(response.headers()["content-type"]).toContain("application/xml");
  const xml = await readFile(await download.path(), "utf8");
  expect(xml).toBe(await response.text());
  expect(xml).toContain('<Host Name="Document"/>');
  expect(xml).toContain('<Set Name="WordApi" MinVersion="1.1"/>');
  expect(xml).toContain("<Permissions>ReadWriteDocument</Permissions>");
  expect(xml).toContain('id="TabHome"');
  expect(xml).toContain('/word/taskpane.html"');

  for (const size of [16, 32, 64, 80, 128]) {
    const path = `/word/assets/icon-${size}.png`;
    expect(xml).toContain(`${path}"`);
    const icon = await publicApi.get(path);
    expect(icon.status(), path).toBe(200);
    expect(icon.headers()["content-type"], path).toContain("image/png");
  }
});

test("disabling Word hides its admin card and manifest while Outlook remains available", async ({
  page,
}) => {
  await page.goto(new URL(integrationsPath, disabledUrl).href);
  await expect(page.getByTestId("outlook-addin-section")).toBeVisible();
  await expect(page.getByTestId("word-addin-section")).toHaveCount(0);
  expect(
    (await page.request.get(new URL(manifestPath, disabledUrl).href)).status(),
  ).toBe(404);
  expect(
    (
      await page.request.get(
        new URL("/api/office-addins/outlook/manifest.xml", disabledUrl).href,
      )
    ).status(),
  ).toBe(200);
});
