import { randomUUID } from 'node:crypto';
import {
  getEffectiveDefaultModel,
  permitEmbeddingModel,
} from '../../src/clients/api/models.client';
import {
  createRecording,
  getRecording,
  uploadRecordingAudio,
} from '../../src/clients/api/recordings.client';
import { addTeamMember } from '../../src/clients/api/teams.client';
import {
  getThread,
  requestThreadCreation,
} from '../../src/clients/api/threads.client';
import { createSilentWav } from '../../src/factories/audio.factory';
import { createRecordingAccessFixture } from '../../src/factories/recording-access.factory';
import { sendMessage } from '../../src/flows/chat.flow';
import { test, expect } from '../../src/fixtures/test';

test('an organization member starts a chat about a team recording only once in the team, and the chat leads back to it', async ({
  browser,
  mail,
}) => {
  test.setTimeout(180_000);
  const key = randomUUID().slice(0, 8);
  const fixture = await createRecordingAccessFixture(
    key,
    mail,
    test.info().outputPath('recording-chat-org.json'),
  );
  const { admin, outsider, team, org } = fixture;
  await permitEmbeddingModel(admin.api);
  const context = await browser.newContext({
    storageState: outsider.storageState,
  });
  const page = await context.newPage();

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
      .poll(async () => (await getRecording(admin.api, recording.id)).status, {
        timeout: 60_000,
      })
      .toBe('ready');
    const model = await getEffectiveDefaultModel(outsider.api);
    const aboutRecording = {
      modelId: model!.id,
      origin: { kind: 'recording' as const, recordingId: recording.id },
    };

    // Outside the team the recording cannot be the subject of a chat.
    expect(
      (await requestThreadCreation(outsider.api, aboutRecording)).status(),
    ).toBe(404);

    await addTeamMember(admin.api, team.id, outsider.id);
    await page.goto(`/recordings/${recording.id}`);
    const starter = page.getByTestId('recording-chat-starter');
    await expect(starter).toBeVisible();
    await sendMessage(page, `Was wurde beschlossen? ${key}`);

    await expect(page).toHaveURL(/\/chats\/[0-9a-f-]+/);
    await expect(page.getByTestId('assistant-message').last()).toContainText(
      `${org.defaultModel.provider}::${org.defaultModel.name}`,
    );
    const threadId = /\/chats\/([0-9a-f-]+)/.exec(page.url())?.[1] ?? '';
    expect(await getThread(outsider.api, threadId)).toMatchObject({
      origin: { kind: 'recording', recordingId: recording.id },
      workspaceId: null,
    });
    await page.getByTestId('chat-source-recording').click();
    await expect(page).toHaveURL(new RegExp(`/recordings/${recording.id}$`));
    await expect(page.getByTestId('recording-page')).toBeVisible();
  } finally {
    await context.close();
    await fixture.dispose();
  }
});
