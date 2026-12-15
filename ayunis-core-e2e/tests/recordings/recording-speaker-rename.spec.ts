import { randomUUID } from 'node:crypto';
import type { Locator, Page } from '@playwright/test';
import { permitEmbeddingModel } from '../../src/clients/api/models.client';
import {
  createRecording,
  getCreatedSummaryId,
  getRecording,
  getRecordingSpeakers,
  requestRecordingSummaryEdit,
  uploadRecordingAudio,
} from '../../src/clients/api/recordings.client';
import { createSilentWav } from '../../src/factories/audio.factory';
import { createRecordingAccessFixture } from '../../src/factories/recording-access.factory';
import { test, expect } from '../../src/fixtures/test';

// The transcription contract server answers with speaker_0 (Speaker 1) and
// speaker_1 (Speaker 2).
const SUMMARY_WITH_TOKENS =
  '## Teilnehmende\n\n- {{speaker:1}} (Vorsitz)\n- {{speaker:2}}\n\n## Aufgaben\n\n- {{speaker:2}} klärt den Förderantrag.';

function speakerIn(scope: Locator, number: number): Locator {
  return scope
    .locator(`[data-testid="speaker-name"][data-speaker-number="${number}"]`)
    .first();
}

async function renameFromCard(
  page: Page,
  speaker: Locator,
  name: string,
): Promise<void> {
  await speaker.hover();
  await page.getByTestId('speaker-card-rename').click();
  await page.getByTestId('recording-speaker-rename-name').fill(name);
  await page.getByTestId('recording-speaker-rename-save').click();
}

async function readClipboard(page: Page) {
  return page.evaluate(async () => {
    const [item] = await navigator.clipboard.read();
    const read = async (type: string) =>
      item.types.includes(type) ? (await item.getType(type)).text() : null;
    return { text: await read('text/plain'), html: await read('text/html') };
  });
}

test('a manager renames speakers from the summary and the transcript, which show the names at once and copy them; a reader sees the names without renaming', async ({
  browser,
  mail,
}) => {
  test.setTimeout(180_000);
  const key = randomUUID().slice(0, 8);
  const fixture = await createRecordingAccessFixture(
    key,
    mail,
    test.info().outputPath('recording-speaker-rename-org.json'),
  );
  const { admin, member, team } = fixture;
  await permitEmbeddingModel(admin.api);
  const contexts = await Promise.all(
    [admin, member].map(({ storageState }) =>
      browser.newContext({
        storageState,
        permissions: ['clipboard-read', 'clipboard-write'],
      }),
    ),
  );
  const [adminPage, memberPage] = await Promise.all(
    contexts.map((context) => context.newPage()),
  );

  try {
    const recording = await createRecording(admin.api, {
      ownerType: 'team',
      teamId: team.id,
      name: `Bauausschuss ${key}`,
    });
    await uploadRecordingAudio(admin.api, recording.id, {
      name: `bauausschuss-${key}.wav`,
      mimeType: 'audio/wav',
      buffer: createSilentWav(5),
    });
    await expect
      .poll(
        async () =>
          (await getRecording(admin.api, recording.id)).summaries[0]?.status,
        { timeout: 60_000 },
      )
      .toBe('ready');
    // A summary as the prompt asks the model to write it.
    expect(
      (
        await requestRecordingSummaryEdit(
          admin.api,
          recording.id,
          await getCreatedSummaryId(admin.api, recording.id),
          SUMMARY_WITH_TOKENS,
        )
      ).status(),
    ).toBe(200);

    await adminPage.goto(`/recordings/${recording.id}`);
    const summary = adminPage.getByTestId('recording-summary-content');
    const transcript = adminPage.getByTestId('recording-transcript');
    await expect(speakerIn(summary, 1)).toBeVisible();
    const unnamedFirst = await speakerIn(summary, 1).textContent();
    expect(unnamedFirst).not.toContain('{{speaker:');

    // Renamed from the summary: the summary and the transcript show it.
    await renameFromCard(adminPage, speakerIn(summary, 1), 'Anna Schmidt');
    await expect(
      adminPage.getByTestId('recording-speaker-rename-dialog'),
    ).toHaveCount(0);
    await expect(speakerIn(summary, 1)).toHaveText('Anna Schmidt');
    await adminPage.getByTestId('recording-tab-transcript').click();
    await expect(speakerIn(transcript, 1)).toHaveText('Anna Schmidt');

    // Renamed from the transcript; a name the backend refuses stays in the
    // dialog with the error on the field.
    await renameFromCard(adminPage, speakerIn(transcript, 2), 'x'.repeat(101));
    await expect(
      adminPage
        .getByTestId('recording-speaker-rename-dialog')
        .locator('[data-slot="form-message"]'),
    ).toBeVisible();
    await adminPage
      .getByTestId('recording-speaker-rename-name')
      .fill('Bernd Weber');
    await adminPage.getByTestId('recording-speaker-rename-save').click();
    await expect(speakerIn(transcript, 2)).toHaveText('Bernd Weber');
    await adminPage.getByTestId('recording-tab-summary').click();
    await expect(speakerIn(summary, 2)).toHaveText('Bernd Weber');

    // Clearing restores "Speaker N"; naming again shows the name again.
    await renameFromCard(adminPage, speakerIn(summary, 1), '');
    await expect(speakerIn(summary, 1)).toHaveText(unnamedFirst!);
    await renameFromCard(adminPage, speakerIn(summary, 1), 'Anna Schmidt');
    await expect(speakerIn(summary, 1)).toHaveText('Anna Schmidt');
    expect(
      (await getRecordingSpeakers(member.api, recording.id)).summary.map(
        (speaker) => speaker.name,
      ),
    ).toEqual(['Anna Schmidt', 'Bernd Weber']);

    // The copy carries the names, as rich and as plain text.
    await adminPage.getByTestId('recording-summary-copy').click();
    await expect
      .poll(async () => (await readClipboard(adminPage)).text)
      .toBe(
        '## Teilnehmende\n\n- Anna Schmidt (Vorsitz)\n- Bernd Weber\n\n## Aufgaben\n\n- Bernd Weber klärt den Förderantrag.',
      );
    const { html } = await readClipboard(adminPage);
    expect(html).toContain('Anna Schmidt');
    expect(html).toContain('Bernd Weber');
    expect(html).not.toContain('{{speaker:');

    // The edit dialog shows the tokens; after saving they still show the
    // names and stay renamable.
    await adminPage.getByTestId('recording-summary-edit').click();
    await expect(
      adminPage.getByTestId('recording-summary-edit-content'),
    ).toHaveValue(SUMMARY_WITH_TOKENS);
    await adminPage
      .getByTestId('recording-summary-edit-content')
      .fill(`${SUMMARY_WITH_TOKENS}\n\n## Offene Punkte\n\n- Keine.`);
    await adminPage.getByTestId('recording-summary-edit-save').click();
    await expect(
      adminPage.getByTestId('recording-summary-edit-dialog'),
    ).toHaveCount(0);
    await expect(speakerIn(summary, 2)).toHaveText('Bernd Weber');
    await speakerIn(summary, 2).hover();
    await expect(adminPage.getByTestId('speaker-card-rename')).toBeVisible();

    // A reader of the team's recordings sees the names and the card, but
    // cannot rename.
    await memberPage.goto(`/recordings/${recording.id}`);
    const readerSummary = memberPage.getByTestId('recording-summary-content');
    await expect(speakerIn(readerSummary, 1)).toHaveText('Anna Schmidt');
    await speakerIn(readerSummary, 1).hover();
    await expect(memberPage.getByTestId('speaker-card')).toContainText(
      'Anna Schmidt',
    );
    await expect(memberPage.getByTestId('speaker-card-rename')).toHaveCount(0);
  } finally {
    await Promise.all(contexts.map((context) => context.close()));
    await fixture.dispose();
  }
});
