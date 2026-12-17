import { randomUUID } from 'node:crypto';
import type { Locator, Page } from '@playwright/test';
import { login } from '../../src/clients/api/auth.client';
import { permitEmbeddingModel } from '../../src/clients/api/models.client';
import {
  createRecording,
  getCreatedSummaryId,
  getRecording,
  getRecordingSpeakers,
  requestRecordingSpeakerRename,
  requestRecordingSummaryEdit,
  uploadRecordingAudio,
} from '../../src/clients/api/recordings.client';
import { findRecordingSummaryRunStatus } from '../../src/clients/database.client';
import { createApiContext } from '../../src/factories/api-context.factory';
import { createSilentWav } from '../../src/factories/audio.factory';
import { createOrg } from '../../src/factories/org.factory';
import { test, expect } from '../../src/fixtures/test';

// In a file named with this marker, the transcription contract server has
// speaker_0 (Speaker 1) introduce themselves as Anna Weber; speaker_1
// (Speaker 2) is never named. The mock model suggests exactly the names
// speakers introduce themselves with.
const SPEAKER_INTRODUCTION_MARKER = 'speaker-introduction';
/** The mock model holds its answer back while the input carries this. */
const SLOW_SUMMARY_MARKER = 'E2E slow response';
// The mock summary names no speakers; a summary as the prompt asks the model
// to write it does.
const SUMMARY_WITH_TOKENS =
  '## Teilnehmende\n\n- {{speaker:1}} (Vorsitz)\n- {{speaker:2}}\n\n## Beschlüsse\n\n- {{speaker:1}} stellt den Haushalt fest.';

function speakers(
  first: { name: string | null; suggested: boolean },
  second: { name: string | null; suggested: boolean },
) {
  return [
    { number: 1, label: 'speaker_0', ...first },
    { number: 2, label: 'speaker_1', ...second },
  ];
}

const unnamed = { name: null, suggested: false };

// Recordings are uploaded by users of their own organizations: the worker
// admin's recording upload limit is shared with the other recording specs.
async function ownOrgAdmin(key: string) {
  const org = await createOrg(
    `recording-speaker-suggestions-${key}`,
    test.info().outputPath(`recording-speaker-suggestions-${key}.json`),
  );
  const api = await createApiContext({ cookies: [], origins: [] });
  await login(api, org.admin.email, org.admin.password);
  await permitEmbeddingModel(api);
  return api;
}

async function uploadIntroduction(
  api: Awaited<ReturnType<typeof ownOrgAdmin>>,
  name: string,
  key: string,
) {
  const recording = await createRecording(api, {
    ownerType: 'personal',
    name,
  });
  await uploadRecordingAudio(api, recording.id, {
    name: `gemeinderat-${SPEAKER_INTRODUCTION_MARKER}-${key}.wav`,
    mimeType: 'audio/wav',
    buffer: createSilentWav(5),
  });
  return recording;
}

async function summaryReady(
  api: Awaited<ReturnType<typeof ownOrgAdmin>>,
  recordingId: string,
) {
  await expect
    .poll(async () => (await getRecording(api, recordingId)).summaries[0]?.status, {
      timeout: 60_000,
    })
    .toBe('ready');
}

test('the AI suggests the name a speaker introduces themselves with; saving it makes it a person’s name, and clearing it leaves "Speaker N"', async () => {
  test.setTimeout(120_000);
  const key = randomUUID().slice(0, 8);
  const api = await ownOrgAdmin(key);
  try {
    const recording = await uploadIntroduction(api, `Gemeinderat ${key}`, key);
    await summaryReady(api, recording.id);

    const suggested = speakers(
      { name: 'Anna Weber', suggested: true },
      unnamed,
    );
    expect(await getRecordingSpeakers(api, recording.id)).toEqual({
      transcript: suggested,
      summary: suggested,
    });

    const saved = await requestRecordingSpeakerRename(
      api,
      recording.id,
      'speaker_0',
      'Anna Weber',
    );
    expect(saved.status()).toBe(200);
    expect(await saved.json()).toEqual({
      speakers: speakers({ name: 'Anna Weber', suggested: false }, unnamed),
    });

    const cleared = await requestRecordingSpeakerRename(
      api,
      recording.id,
      'speaker_0',
      null,
    );
    expect(cleared.status()).toBe(200);
    expect(await getRecordingSpeakers(api, recording.id)).toEqual({
      transcript: speakers(unnamed, unnamed),
      summary: speakers(unnamed, unnamed),
    });
  } finally {
    await api.dispose();
  }
});

test('a name a manager sets while the summary is written survives the suggestion and is not marked as suggested', async () => {
  test.setTimeout(120_000);
  const key = randomUUID().slice(0, 8);
  const api = await ownOrgAdmin(key);
  try {
    const recording = await uploadIntroduction(
      api,
      `${SLOW_SUMMARY_MARKER} ${key}`,
      key,
    );
    await expect
      .poll(() => findRecordingSummaryRunStatus(recording.id), {
        timeout: 60_000,
      })
      .toBe('running');

    expect(
      (
        await requestRecordingSpeakerRename(
          api,
          recording.id,
          'speaker_0',
          'Daniel Benner',
        )
      ).status(),
    ).toBe(200);
    await summaryReady(api, recording.id);

    expect((await getRecordingSpeakers(api, recording.id)).summary).toEqual(
      speakers({ name: 'Daniel Benner', suggested: false }, unnamed),
    );
  } finally {
    await api.dispose();
  }
});

function speakerIn(scope: Locator, number: number): Locator {
  return scope.locator(
    `[data-testid="speaker-name"][data-speaker-number="${number}"]`,
  );
}

function suggestedMarkerIn(scope: Locator): Locator {
  return scope.getByTestId('speaker-suggested-marker');
}

async function readClipboard(page: Page) {
  return page.evaluate(async () => {
    const [item] = await navigator.clipboard.read();
    const read = async (type: string) =>
      item.types.includes(type) ? (await item.getType(type)).text() : null;
    return { text: await read('text/plain'), html: await read('text/html') };
  });
}

test('a suggested speaker name shows with a sparkle in the summary, the transcript and the card, copies as the name alone, and loses the sparkle once the rename dialog is saved unchanged', async ({
  browser,
}) => {
  test.setTimeout(150_000);
  const key = randomUUID().slice(0, 8);
  const api = await ownOrgAdmin(key);
  const context = await browser.newContext({
    storageState: await api.storageState(),
    permissions: ['clipboard-read', 'clipboard-write'],
  });
  const page = await context.newPage();
  try {
    const recording = await uploadIntroduction(api, `Gemeinderat ${key}`, key);
    await summaryReady(api, recording.id);
    expect(
      (
        await requestRecordingSummaryEdit(
          api,
          recording.id,
          await getCreatedSummaryId(api, recording.id),
          SUMMARY_WITH_TOKENS,
        )
      ).status(),
    ).toBe(200);

    await page.goto(`/recordings/${recording.id}`);
    const summary = page.getByTestId('recording-summary-content');
    const transcript = page.getByTestId('recording-transcript');

    // Only the suggested speaker carries the sparkle, which screen readers
    // announce and which adds no text to the name.
    await expect(speakerIn(summary, 1)).toHaveCount(2);
    for (const speaker of await speakerIn(summary, 1).all()) {
      await expect(speaker).toHaveText('Anna Weber');
      await expect(suggestedMarkerIn(speaker)).toBeVisible();
    }
    await expect(suggestedMarkerIn(speakerIn(summary, 1).first())).toHaveRole(
      'img',
    );
    await expect(
      suggestedMarkerIn(speakerIn(summary, 1).first()),
    ).toHaveAccessibleName(/.+/);
    await expect(speakerIn(summary, 2)).toBeVisible();
    await expect(suggestedMarkerIn(speakerIn(summary, 2))).toHaveCount(0);
    const unnamedSecond = await speakerIn(summary, 2).textContent();

    // The card shows the marker too, and the manager may rename.
    await speakerIn(summary, 1).first().hover();
    const card = page.getByTestId('speaker-card');
    await expect(card).toContainText('Anna Weber');
    await expect(suggestedMarkerIn(card)).toBeVisible();
    await expect(page.getByTestId('speaker-card-rename')).toBeVisible();

    // The copy carries the name without the sparkle.
    await page.getByTestId('recording-summary-copy').click();
    await expect
      .poll(async () => (await readClipboard(page)).text)
      .toBe(
        `## Teilnehmende\n\n- Anna Weber (Vorsitz)\n- ${unnamedSecond}\n\n## Beschlüsse\n\n- Anna Weber stellt den Haushalt fest.`,
      );
    const { html } = await readClipboard(page);
    expect(html).toContain('Anna Weber');
    expect(html).not.toContain('speaker-suggested-marker');
    expect(html).not.toContain('<svg');

    await page.getByTestId('recording-tab-transcript').click();
    await expect(speakerIn(transcript, 1)).toHaveCount(2);
    for (const speaker of await speakerIn(transcript, 1).all()) {
      await expect(speaker).toHaveText('Anna Weber');
      await expect(suggestedMarkerIn(speaker)).toBeVisible();
    }
    await expect(suggestedMarkerIn(speakerIn(transcript, 2))).toHaveCount(0);

    // Saving the prefilled dialog unchanged makes it a person's name: the
    // sparkle leaves the transcript and the summary without a reload.
    await speakerIn(transcript, 1).first().hover();
    await page.getByTestId('speaker-card-rename').click();
    await expect(page.getByTestId('recording-speaker-rename-name')).toHaveValue(
      'Anna Weber',
    );
    await page.getByTestId('recording-speaker-rename-save').click();
    await expect(page.getByTestId('recording-speaker-rename-dialog')).toHaveCount(
      0,
    );
    await expect(suggestedMarkerIn(transcript)).toHaveCount(0);
    await expect(speakerIn(transcript, 1).first()).toHaveText('Anna Weber');
    await page.getByTestId('recording-tab-summary').click();
    await expect(speakerIn(summary, 1).first()).toHaveText('Anna Weber');
    await expect(suggestedMarkerIn(summary)).toHaveCount(0);
    expect((await getRecordingSpeakers(api, recording.id)).summary).toEqual(
      speakers({ name: 'Anna Weber', suggested: false }, unnamed),
    );
  } finally {
    await context.close();
    await api.dispose();
  }
});
