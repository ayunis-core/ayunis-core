import { randomUUID } from 'node:crypto';
import type { APIResponse } from '@playwright/test';
import { permitEmbeddingModel } from '../../src/clients/api/models.client';
import {
  createRecording,
  getCreatedSummaryId,
  getRecording,
  getRecordingSpeakers,
  getRecordingTranscript,
  requestRecordingDeletion,
  requestRecordingSpeakerRename,
  requestRecordingSummary,
  requestRecordingTranscript,
  uploadRecordingAudio,
} from '../../src/clients/api/recordings.client';
import { countRecordingSpeakerNames } from '../../src/clients/database.client';
import { createSilentWav } from '../../src/factories/audio.factory';
import { createRecordingAccessFixture } from '../../src/factories/recording-access.factory';
import { test, expect } from '../../src/fixtures/test';

// The transcription contract server answers with speaker_0 (Speaker 1) and
// speaker_1 (Speaker 2), neither of whom introduces themselves, so the mock
// model suggests no names.
function speakers(first: string | null, second: string | null) {
  return [
    { number: 1, label: 'speaker_0', name: first, suggested: false },
    { number: 2, label: 'speaker_1', name: second, suggested: false },
  ];
}

async function errorCode(response: APIResponse): Promise<string> {
  return ((await response.json()) as { code: string }).code;
}

test('managers name the speakers of a team recording, readers see the names but cannot rename, others see nothing, and a personal recording is named only by its owner', async ({
  api,
  mail,
}) => {
  test.setTimeout(180_000);
  const key = randomUUID().slice(0, 8);
  const fixture = await createRecordingAccessFixture(
    key,
    mail,
    test.info().outputPath('recording-speaker-names-org.json'),
  );
  const { admin, member, outsider, team } = fixture;
  await permitEmbeddingModel(admin.api);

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
    const expectNames = async (first: string | null, second: string | null) =>
      expect(await getRecordingSpeakers(member.api, recording.id)).toEqual({
        transcript: speakers(first, second),
        summary: speakers(first, second),
      });

    // Unnamed at first; a member who may only read the team's recordings
    // cannot name a speaker.
    await expectNames(null, null);
    const denied = await requestRecordingSpeakerRename(
      member.api,
      recording.id,
      'speaker_0',
      'Anna Schmidt',
    );
    expect(denied.status()).toBe(403);

    // An organization member outside the team and a user of another
    // organization neither read nor name its speakers.
    const summaryId = await getCreatedSummaryId(admin.api, recording.id);
    for (const stranger of [outsider.api, api]) {
      expect(
        (
          await requestRecordingSpeakerRename(
            stranger,
            recording.id,
            'speaker_0',
            'Anna Schmidt',
          )
        ).status(),
      ).toBe(404);
      expect(
        (await requestRecordingTranscript(stranger, recording.id)).status(),
      ).toBe(404);
      expect(
        (
          await requestRecordingSummary(stranger, recording.id, summaryId)
        ).status(),
      ).toBe(404);
    }
    await expectNames(null, null);

    // The manager names, renames, clears and names again; the trimmed name
    // shows in the transcript and the summary of the reader.
    const named = await requestRecordingSpeakerRename(
      admin.api,
      recording.id,
      'speaker_0',
      '  Anna Schmidt  ',
    );
    expect(named.status()).toBe(200);
    expect(await named.json()).toEqual({
      speakers: speakers('Anna Schmidt', null),
    });
    await expectNames('Anna Schmidt', null);

    expect(
      (
        await requestRecordingSpeakerRename(
          admin.api,
          recording.id,
          'speaker_0',
          'Anna Müller',
        )
      ).status(),
    ).toBe(200);
    // One person split into two labels: several speakers share a name.
    expect(
      (
        await requestRecordingSpeakerRename(
          admin.api,
          recording.id,
          'speaker_1',
          'Anna Müller',
        )
      ).status(),
    ).toBe(200);
    await expectNames('Anna Müller', 'Anna Müller');

    expect(
      (
        await requestRecordingSpeakerRename(
          admin.api,
          recording.id,
          'speaker_0',
          null,
        )
      ).status(),
    ).toBe(200);
    await expectNames(null, 'Anna Müller');
    expect(
      (
        await requestRecordingSpeakerRename(
          admin.api,
          recording.id,
          'speaker_0',
          'Anna Schmidt',
        )
      ).status(),
    ).toBe(200);
    await expectNames('Anna Schmidt', 'Anna Müller');

    // Invalid names and unknown labels change nothing.
    for (const name of ['   ', 'x'.repeat(101)]) {
      const invalid = await requestRecordingSpeakerRename(
        admin.api,
        recording.id,
        'speaker_0',
        name,
      );
      expect(invalid.status()).toBe(400);
      expect(await errorCode(invalid)).toBe('VALIDATION_ERROR');
    }
    const unknown = await requestRecordingSpeakerRename(
      admin.api,
      recording.id,
      'speaker_7',
      'Jemand',
    );
    expect(unknown.status()).toBe(404);
    expect(await errorCode(unknown)).toBe('RECORDING_SPEAKER_NOT_FOUND');
    await expectNames('Anna Schmidt', 'Anna Müller');

    // A personal recording is read and named only by its owner.
    const personal = await createRecording(member.api, {
      ownerType: 'personal',
      name: `Notizen ${key}`,
    });
    await uploadRecordingAudio(member.api, personal.id, {
      name: `notizen-${key}.wav`,
      mimeType: 'audio/wav',
      buffer: createSilentWav(5),
    });
    await expect
      .poll(
        async () => (await getRecordingTranscript(member.api, personal.id)).length,
        { timeout: 60_000 },
      )
      .toBeGreaterThan(0);
    expect(
      (
        await requestRecordingSpeakerRename(
          admin.api,
          personal.id,
          'speaker_1',
          'Bernd',
        )
      ).status(),
    ).toBe(404);
    expect(
      (await requestRecordingTranscript(admin.api, personal.id)).status(),
    ).toBe(404);
    const owned = await requestRecordingSpeakerRename(
      member.api,
      personal.id,
      'speaker_1',
      'Bernd',
    );
    expect(owned.status()).toBe(200);
    expect(await owned.json()).toEqual({ speakers: speakers(null, 'Bernd') });

    // Deleting the recording deletes its speaker names.
    expect(await countRecordingSpeakerNames(recording.id)).toBe(2);
    expect(
      (await requestRecordingDeletion(admin.api, recording.id)).status(),
    ).toBe(204);
    expect(await countRecordingSpeakerNames(recording.id)).toBe(0);
  } finally {
    await fixture.dispose();
  }
});
