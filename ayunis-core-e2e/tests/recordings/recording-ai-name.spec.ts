import { randomUUID } from 'node:crypto';
import type { APIRequestContext } from '@playwright/test';
import {
  login,
  markWelcomeVideoSeen,
} from '../../src/clients/api/auth.client';
import {
  getEffectiveLanguageModels,
  permitEmbeddingModel,
} from '../../src/clients/api/models.client';
import {
  createRecording,
  getRecording,
  getCreatedSummaryId,
  getRecordingSummary,
  requestRecordingRename,
  requestRecordingSummaryRetry,
  uploadRecordingAudio,
} from '../../src/clients/api/recordings.client';
import {
  createSuperAdminSubscription,
  e2eSubscriptionBilling,
  updateSuperAdminMonthlyCredits,
} from '../../src/clients/api/super-admin-subscriptions.client';
import { findRecordingSummaryRunStatus } from '../../src/clients/database.client';
import {
  HELD_TRANSCRIPTION_MARKER,
  SLOW_SUMMARY_MARKER,
  transcriptionMock,
} from '../../src/clients/mistral-transcription-mock.client';
import { createApiContext } from '../../src/factories/api-context.factory';
import { createSilentWav } from '../../src/factories/audio.factory';
import { createOrg } from '../../src/factories/org.factory';
import { test, expect } from '../../src/fixtures/test';
import { createRecordingInDialog } from '../../src/flows/recording-create.flow';

// The mock model starts every summary with this title line, followed by
// "<provider>::<model>". Recordings are uploaded by users of their own
// organizations: the worker admin's recording upload limit is shared with
// the other recording specs.
const MOCK_TITLE = 'Sitzung des Gemeinderats';
const SUMMARY_TIMEOUT = { timeout: 60_000 };

function audio(name: string) {
  return {
    name: `${name}.wav`,
    mimeType: 'audio/wav',
    buffer: createSilentWav(5),
  };
}

function placeholderFor(createdAt: string): string {
  const date = new Intl.DateTimeFormat('de-DE', {
    timeZone: 'Europe/Berlin',
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
  }).format(new Date(createdAt));
  return `Besprechung vom ${date}`;
}

async function ownOrgAdmin(key: string) {
  const org = await createOrg(
    `recording-ai-name-${key}`,
    test.info().outputPath(`recording-ai-name-${key}.json`),
  );
  const api = await createApiContext({ cookies: [], origins: [] });
  await login(api, org.admin.email, org.admin.password);
  await permitEmbeddingModel(api);
  const [defaultModel] = await getEffectiveLanguageModels(api);
  return { api, orgId: org.orgId, defaultModel };
}

async function untilSummary(
  api: APIRequestContext,
  recordingId: string,
  status: 'ready' | 'failed',
) {
  await expect
    .poll(
      async () => (await getRecording(api, recordingId)).summaries[0]?.status,
      SUMMARY_TIMEOUT,
    )
    .toBe(status);
  return getRecording(api, recordingId);
}

test('a recording created in the dialog without a name is called after its date until its summary names it, one created with a name keeps it', async ({
  browser,
}) => {
  test.setTimeout(180_000);
  const key = randomUUID().slice(0, 8);
  const uploader = await ownOrgAdmin(key);
  const context = await browser.newContext({
    storageState: await uploader.api.storageState(),
  });
  const heldFile = audio(`${HELD_TRANSCRIPTION_MARKER}-${key}`);
  try {
    const page = await context.newPage();
    const unnamedId = await createRecordingInDialog(page, heldFile);
    const namedId = await createRecordingInDialog(
      page,
      audio(`b-${key}`),
      `Bauausschuss ${key}`,
    );

    // Held in transcription, so its summary can't have named it yet.
    await expect
      .poll(() => transcriptionMock.held(uploader.api), SUMMARY_TIMEOUT)
      .toContain(heldFile.name);
    const unnamed = await getRecording(uploader.api, unnamedId);
    expect(unnamed.name).toBe(placeholderFor(unnamed.createdAt));
    await transcriptionMock.release(uploader.api, heldFile.name);

    expect((await untilSummary(uploader.api, unnamedId, 'ready')).name).toBe(
      MOCK_TITLE,
    );
    expect((await untilSummary(uploader.api, namedId, 'ready')).name).toBe(
      `Bauausschuss ${key}`,
    );
    // The title line is not part of the stored summary.
    const summary = await getRecordingSummary(
      uploader.api,
      unnamedId,
      await getCreatedSummaryId(uploader.api, unnamedId),
    );
    const { provider, name } = uploader.defaultModel;
    expect(summary).toBe(`${provider}::${name}`);

    await page.goto('/recordings');
    await expect(page.getByTestId(`recording-card-${unnamedId}`)).toContainText(
      MOCK_TITLE,
    );
    await expect(page.getByTestId(`recording-card-${namedId}`)).toContainText(
      `Bauausschuss ${key}`,
    );
  } finally {
    await transcriptionMock.release(uploader.api, heldFile.name);
    await context.close();
    await uploader.api.dispose();
  }
});

test('a recording renamed while its summary is written keeps the name it was given', async () => {
  test.setTimeout(120_000);
  const key = randomUUID().slice(0, 8);
  const uploader = await ownOrgAdmin(key);
  try {
    const recording = await createRecording(uploader.api, {
      ownerType: 'personal',
    });
    await uploadRecordingAudio(
      uploader.api,
      recording.id,
      audio(`${SLOW_SUMMARY_MARKER}-${key}`),
    );
    await expect
      .poll(() => findRecordingSummaryRunStatus(recording.id), SUMMARY_TIMEOUT)
      .toBe('running');

    const renamed = await requestRecordingRename(
      uploader.api,
      recording.id,
      `Haushaltsausschuss ${key}`,
    );
    expect(renamed.status()).toBe(200);

    expect(
      await untilSummary(uploader.api, recording.id, 'ready'),
    ).toMatchObject({ name: `Haushaltsausschuss ${key}` });
  } finally {
    await uploader.api.dispose();
  }
});

test('a summary that fails leaves the placeholder name, and the summary of a successful try again names the recording', async () => {
  test.setTimeout(180_000);
  const key = randomUUID().slice(0, 8);
  const uploader = await ownOrgAdmin(key);
  const superAdmin = await createApiContext({ cookies: [], origins: [] });
  try {
    await login(superAdmin, 'admin@demo.local', 'admin');
    await markWelcomeVideoSeen(superAdmin);
    await createSuperAdminSubscription(superAdmin, uploader.orgId, {
      ...e2eSubscriptionBilling,
      type: 'USAGE_BASED',
      monthlyCredits: 1,
    });
    const recording = await createRecording(uploader.api, {
      ownerType: 'personal',
    });
    // An upload is refused while the budget is used up, so it runs out
    // after this one was admitted.
    await uploadRecordingAudio(uploader.api, recording.id, audio(`c-${key}`), {
      beforeComplete: () =>
        updateSuperAdminMonthlyCredits(superAdmin, uploader.orgId, {
          monthlyCredits: 0,
        }),
    });

    expect(
      await untilSummary(uploader.api, recording.id, 'failed'),
    ).toMatchObject({
      name: placeholderFor(recording.createdAt),
      summaries: [{ failureCode: 'CREDIT_BUDGET_EXCEEDED' }],
    });

    await updateSuperAdminMonthlyCredits(superAdmin, uploader.orgId, {
      monthlyCredits: 10_000,
    });
    expect(
      (
        await requestRecordingSummaryRetry(
          uploader.api,
          recording.id,
          await getCreatedSummaryId(uploader.api, recording.id),
        )
      ).status(),
    ).toBe(200);
    expect((await untilSummary(uploader.api, recording.id, 'ready')).name).toBe(
      MOCK_TITLE,
    );
  } finally {
    await superAdmin.dispose();
    await uploader.api.dispose();
  }
});
