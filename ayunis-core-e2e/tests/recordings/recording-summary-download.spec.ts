import { readFile } from "node:fs/promises";
import { randomUUID } from "node:crypto";
import { permitEmbeddingModel } from "../../src/clients/api/models.client";
import {
  createRecording,
  getCreatedSummaryId,
  getRecording,
  requestRecordingSummaryExport,
  uploadRecordingAudio,
} from "../../src/clients/api/recordings.client";
import { createSilentWav } from "../../src/factories/audio.factory";
import { createRecordingAccessFixture } from "../../src/factories/recording-access.factory";
import { test, expect } from "../../src/fixtures/test";

test("a reader of a team recording downloads its summary as Word and PDF; a member outside the team cannot", async ({
  browser,
  mail,
}) => {
  test.setTimeout(180_000);
  const key = randomUUID().slice(0, 8);
  const fixture = await createRecordingAccessFixture(
    key,
    mail,
    test.info().outputPath("recording-summary-download-org.json"),
  );
  const { admin, member, outsider, team } = fixture;
  await permitEmbeddingModel(admin.api);
  const context = await browser.newContext({
    storageState: member.storageState,
  });
  const page = await context.newPage();

  try {
    const name = `Bauausschuss ${key}`;
    const recording = await createRecording(admin.api, {
      ownerType: "team",
      teamId: team.id,
      name,
    });
    await uploadRecordingAudio(admin.api, recording.id, {
      name: `bauausschuss-${key}.wav`,
      mimeType: "audio/wav",
      buffer: createSilentWav(5),
    });
    await expect
      .poll(
        async () =>
          (await getRecording(admin.api, recording.id)).summaries[0]?.status,
        { timeout: 60_000 },
      )
      .toBe("ready");

    expect(
      (
        await requestRecordingSummaryExport(
          outsider.api,
          recording.id,
          await getCreatedSummaryId(admin.api, recording.id),
          "pdf",
        )
      ).status(),
    ).toBe(404);

    await page.goto(`/recordings/${recording.id}`);
    for (const [format, signature] of [
      ["docx", "PK"],
      ["pdf", "%PDF"],
    ] as const) {
      const trigger = page.getByTestId("recording-summary-download");
      await expect(trigger).toHaveAttribute("aria-busy", "false");
      // A click while the previous menu still animates out would dismiss
      // the new one as a click outside it.
      await expect(page.getByRole("menu")).toHaveCount(0);
      await trigger.click();
      const item = page.getByTestId(`recording-summary-download-${format}`);
      await expect(item).toBeVisible();
      const download = page.waitForEvent("download");
      await item.click();
      const file = await download;
      expect(file.suggestedFilename()).toBe(`${name}.${format}`);
      const bytes = await readFile(await file.path());
      expect(bytes.subarray(0, signature.length).toString("latin1")).toBe(
        signature,
      );
    }
  } finally {
    await context.close();
    await fixture.dispose();
  }
});
