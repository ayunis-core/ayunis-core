import { randomUUID } from 'node:crypto';
import { login } from '../../src/clients/api/auth.client';
import { permitEmbeddingModel } from '../../src/clients/api/models.client';
import {
  createRecording,
  getRecording,
  getRecordingSpeakers,
  requestRecordingSpeakerRename,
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
    .poll(async () => (await getRecording(api, recordingId)).summary?.status, {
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
