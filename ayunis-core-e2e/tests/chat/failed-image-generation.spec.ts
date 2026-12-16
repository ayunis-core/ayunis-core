import { test, expect } from "../../src/fixtures/test";
import {
  exhaustImageFairUseQuota,
  resetImageFairUseQuota,
} from "../../src/clients/fair-use-database.client";
import { editUploadedPhoto, generatedImage } from "../../src/flows/chat.flow";

test("shows an image generation refused by the fair-use limit as failed, live and after reload", async ({
  page,
  api,
  org,
}) => {
  const failedCard = page.getByTestId("generate-image-failed");
  const imageStep = page
    .getByTestId("agent-run-tool-step")
    .and(page.locator('[data-tool-name="generate_image"]'));

  await exhaustImageFairUseQuota(org.admin.email);
  try {
    await editUploadedPhoto(page, api);

    await expect(failedCard).toBeVisible();
    await expect(imageStep).toHaveAttribute("data-status", "failed");
    await expect(generatedImage(page)).toHaveCount(0);

    await page.reload();
    await expect(failedCard).toBeVisible();
    await expect(imageStep).toHaveAttribute("data-status", "failed");
    await expect(generatedImage(page)).toHaveCount(0);
  } finally {
    await resetImageFairUseQuota(org.admin.email);
  }
});
