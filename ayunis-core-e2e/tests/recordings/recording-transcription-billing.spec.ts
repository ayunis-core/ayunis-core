import { randomUUID } from 'node:crypto';
import {
  getAuthenticatedPrincipalId,
  login,
} from '../../src/clients/api/auth.client';
import { generatedApi } from '../../src/clients/api/generated-api';
import {
  getEffectiveDefaultModel,
  permitEmbeddingModel,
} from '../../src/clients/api/models.client';
import {
  createRecording,
  getRecording,
  uploadRecordingAudio,
} from '../../src/clients/api/recordings.client';
import {
  createEmptyThread,
  uploadThreadFile,
} from '../../src/clients/api/threads.client';
import { findOrganizationUsage } from '../../src/clients/usage-database.client';
import {
  HELD_TRANSCRIPTION_MARKER,
  transcriptionMock,
} from '../../src/clients/mistral-transcription-mock.client';
import { createApiContext } from '../../src/factories/api-context.factory';
import { createSilentWav } from '../../src/factories/audio.factory';
import { createOrg } from '../../src/factories/org.factory';
import { createRecordingAccessFixture } from '../../src/factories/recording-access.factory';
import { test, expect } from '../../src/fixtures/test';

// The contract server reports 4 billed audio seconds for every transcription.
// Whether they are charged depends on the platform's transcription price,
// which these tests leave alone: other specs rely on it being unset.
const BILLED_SECONDS = 4;
const TIMEOUT = { timeout: 60_000 };

function audio(name: string) {
  return {
    name: `${name}.wav`,
    mimeType: 'audio/wav',
    buffer: createSilentWav(5),
  };
}

test('transcribing a recording is billed as recordings usage of its uploader, an audio file in a chat as document processing', async () => {
  test.setTimeout(180_000);
  const key = randomUUID().slice(0, 8);
  // An organization of its own: the worker admin's recording upload limit is
  // shared with the other recording specs.
  const org = await createOrg(
    `transcription-billing-${key}`,
    test.info().outputPath(`transcription-billing-${key}.json`),
  );
  const api = await createApiContext({ cookies: [], origins: [] });
  try {
    await login(api, org.admin.email, org.admin.password);
    await permitEmbeddingModel(api);
    const uploaderId = await getAuthenticatedPrincipalId(api);
    const audioUsage = async () =>
      (await findOrganizationUsage(org.orgId)).filter(
        ({ kind }) => kind === 'audio',
      );

    const recording = await createRecording(api, { ownerType: 'personal' });
    await uploadRecordingAudio(api, recording.id, audio(`rat-${key}`));
    await expect
      .poll(async () => (await getRecording(api, recording.id)).status, TIMEOUT)
      .toBe('ready');
    const defaultModel = await getEffectiveDefaultModel(api);
    const threadId = (await createEmptyThread(api, defaultModel?.id ?? '')).id;
    const sourceId = await uploadThreadFile(api, threadId, audio(`chat-${key}`));
    await expect
      .poll(async () => {
        const sources =
          await generatedApi.threadSourcesControllerGetThreadSources(threadId, {
            api,
          });
        return sources.find(({ id }) => id === sourceId)?.status;
      }, TIMEOUT)
      .toBe('ready');

    const billed = {
      kind: 'audio',
      attribution: 'user',
      userId: uploaderId,
      provider: 'mistral',
      audioSeconds: BILLED_SECONDS,
    };
    expect(await audioUsage()).toEqual([
      expect.objectContaining({ ...billed, category: 'recordings' }),
      expect.objectContaining({ ...billed, category: 'document_processing' }),
    ]);
  } finally {
    await api.dispose();
  }
});

test('a recording whose uploader was deleted while it was transcribed is transcribed, and its summary is generated and billed to the organization', async ({
  mail,
}) => {
  test.setTimeout(180_000);
  const key = randomUUID().slice(0, 8);
  const fixture = await createRecordingAccessFixture(
    key,
    mail,
    test.info().outputPath(`transcription-billing-deleted-${key}.json`),
  );
  const { admin, member, team } = fixture;
  try {
    await permitEmbeddingModel(admin.api);
    await fixture.setUserRecordingPermissions([
      'manage_recordings',
      'manage_team_recordings',
    ]);
    const recording = await createRecording(member.api, {
      ownerType: 'team',
      teamId: team.id,
      name: `Bauausschuss ${key}`,
    });
    const held = audio(`${HELD_TRANSCRIPTION_MARKER}-${key}`);
    await uploadRecordingAudio(member.api, recording.id, held);
    await expect
      .poll(() => transcriptionMock.held(admin.api), TIMEOUT)
      .toContain(held.name);

    await generatedApi.userControllerDeleteUser(member.id, { api: admin.api });
    await transcriptionMock.release(admin.api, held.name);

    await expect
      .poll(
        async () => (await getRecording(admin.api, recording.id)).summaries[0]?.status,
        TIMEOUT,
      )
      .toBe('ready');
    const usage = (await findOrganizationUsage(fixture.org.orgId)).map(
      ({ kind, category, attribution, userId }) => ({
        kind,
        category,
        attribution,
        userId,
      }),
    );
    const summaryCall = {
      kind: 'tokens',
      category: 'recordings',
      attribution: 'organization',
      userId: null,
    };
    // The transcription and the embedding of the transcript stay the deleted
    // uploader's entries; the speaker suggestion and the summary, made after
    // the deletion, are the organization's.
    expect(usage).toEqual([
      {
        kind: 'audio',
        category: 'recordings',
        attribution: 'user',
        userId: null,
      },
      {
        kind: 'tokens',
        category: 'recordings',
        attribution: 'user',
        userId: null,
      },
      summaryCall,
      summaryCall,
    ]);
  } finally {
    await fixture.dispose();
  }
});
