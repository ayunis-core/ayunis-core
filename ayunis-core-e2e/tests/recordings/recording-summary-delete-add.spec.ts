import { randomUUID } from 'node:crypto';
import type { APIRequestContext, Browser } from '@playwright/test';
import { generatedApi } from '../../src/clients/api/generated-api';
import {
  getEffectiveDefaultModel,
  getEffectiveLanguageModels,
  permitEmbeddingModel,
} from '../../src/clients/api/models.client';
import { BUILT_IN_RECORDING_TEMPLATE_ID } from '../../src/clients/api/recording-templates.client';
import {
  createRecording,
  getCreatedSummaryId,
  getRecording,
  requestRecordingSummaryAddition,
  requestRecordingSummaryDeletion,
} from '../../src/clients/api/recordings.client';
import { requestThreadCreation } from '../../src/clients/api/threads.client';
import {
  countRecordingSummaryRows,
  findRecordingAudioRows,
  findRecordingAudioSourceId,
  findRecordingUploadCount,
  findRecordingUsageModels,
} from '../../src/clients/database.client';
import { createRecordingAccessFixture } from '../../src/factories/recording-access.factory';
import { sendMessage } from '../../src/flows/chat.flow';
import {
  searchRecordingsInNewChat,
  uploadSearchableAudio,
} from '../../src/flows/recording-search.flow';
import { test, expect } from '../../src/fixtures/test';

// Same database, served by a second backend that leaves recordings off for
// organizations without a setting (see .github/workflows/e2e-tests.yml).
const disabledApiUrl =
  process.env.E2E_RECORDINGS_DISABLED_API_URL ??
  process.env.E2E_RECORDINGS_DISABLED_BASE_URL ??
  'http://localhost:3003';

const SUMMARY_TIMEOUT = { timeout: 60_000 };

async function openAs(browser: Browser, api: APIRequestContext) {
  const context = await browser.newContext({
    storageState: await api.storageState(),
  });
  return { context, page: await context.newPage() };
}

/** What deleting the given minutes and adding minutes answer the user. */
async function deleteAndAddStatuses(
  api: APIRequestContext,
  recordingId: string,
  summaryId: string,
): Promise<number[]> {
  return [
    (await requestRecordingSummaryDeletion(api, recordingId, summaryId)).status(),
    (
      await requestRecordingSummaryAddition(
        api,
        recordingId,
        BUILT_IN_RECORDING_TEMPLATE_ID,
      )
    ).status(),
  ];
}

test('readers of team, organization and workspace recordings can neither delete nor add minutes and see no controls for it, users who cannot read a recording find nothing, and a manager deletes them', async ({
  browser,
  mail,
}) => {
  test.setTimeout(240_000);
  const key = randomUUID().slice(0, 8);
  const fixture = await createRecordingAccessFixture(
    key,
    mail,
    test.info().outputPath('recording-summary-delete-org.json'),
  );
  const { admin, member, outsider, team } = fixture;
  const sessions: Awaited<ReturnType<typeof openAs>>[] = [];
  try {
    await permitEmbeddingModel(admin.api);
    const teamRecording = await createRecording(admin.api, {
      ownerType: 'team',
      teamId: team.id,
      name: `Bauausschuss ${key}`,
    });
    await uploadSearchableAudio(admin.api, teamRecording.id, {
      withSummary: true,
    });
    const orgRecording = await createRecording(admin.api, {
      ownerType: 'org',
      name: `Bürgerversammlung ${key}`,
    });
    const workspace = await generatedApi.workspacesControllerCreate(
      { name: `Vorbesprechung ${key}`, icon: 'building-2' },
      { api: admin.api },
    );
    await generatedApi.workspaceMembersControllerAdd(
      workspace.id,
      { userIds: [member.id], role: 'user' },
      { api: admin.api },
    );
    const workspaceRecording = await createRecording(admin.api, {
      ownerType: 'workspace',
      workspaceId: workspace.id,
      name: `Vorbesprechung ${key}`,
    });

    // The member reads all three but manages none of them: neither the team
    // nor the organization permission, and only a user in the workspace. The
    // access check comes first, so minutes the recording does not have are
    // refused alike.
    const teamSummaryId = await getCreatedSummaryId(admin.api, teamRecording.id);
    expect(
      await deleteAndAddStatuses(member.api, teamRecording.id, teamSummaryId),
    ).toEqual([403, 403]);
    for (const recording of [orgRecording, workspaceRecording]) {
      expect(
        await deleteAndAddStatuses(member.api, recording.id, randomUUID()),
      ).toEqual([403, 403]);
    }
    // Outside the team the team recording does not exist.
    expect(
      await deleteAndAddStatuses(outsider.api, teamRecording.id, teamSummaryId),
    ).toEqual([404, 404]);

    const reader = await openAs(browser, member.api);
    sessions.push(reader);
    await reader.page.goto(`/recordings/${teamRecording.id}`);
    await reader.page.getByTestId('recording-tab-summary').click();
    await expect(
      reader.page.getByTestId('recording-summary-card'),
    ).toHaveAttribute('data-summary-status', 'ready');
    await expect(reader.page.getByTestId('recording-summary-delete')).toHaveCount(
      0,
    );
    await reader.page.getByTestId('recording-summary-switcher').click();
    await expect(
      reader.page.getByTestId('recording-summary-switcher-item'),
    ).toHaveCount(1);
    await expect(
      reader.page.getByTestId('recording-summary-switcher-add'),
    ).toHaveCount(0);
    await reader.page.keyboard.press('Escape');

    // The manager passes the same checks: the minutes of the team recording
    // are deleted, and the others have no transcript to add minutes to.
    const manager = await openAs(browser, admin.api);
    sessions.push(manager);
    await manager.page.goto(`/recordings/${teamRecording.id}`);
    await manager.page.getByTestId('recording-tab-summary').click();
    await manager.page.getByTestId('recording-summary-delete').click();
    await manager.page.getByTestId('confirmation-confirm').click();
    await expect(
      manager.page.getByTestId('recording-summary-empty'),
    ).toBeVisible();
    await expect(manager.page.getByTestId('recording-summary-add')).toBeVisible();
    for (const recording of [orgRecording, workspaceRecording]) {
      expect(
        (
          await requestRecordingSummaryAddition(
            admin.api,
            recording.id,
            BUILT_IN_RECORDING_TEMPLATE_ID,
          )
        ).status(),
      ).toBe(409);
    }

    // The reader sees that the minutes are gone, without a way to add them.
    await reader.page.reload();
    await reader.page.getByTestId('recording-tab-summary').click();
    await expect(
      reader.page.getByTestId('recording-summary-empty'),
    ).toBeVisible();
    await expect(reader.page.getByTestId('recording-summary-add')).toHaveCount(
      0,
    );
    expect(await getRecording(member.api, teamRecording.id)).toMatchObject({
      status: 'ready',
      summaries: [],
    });
  } finally {
    await Promise.all(sessions.map(({ context }) => context.close()));
    await fixture.dispose();
  }
});

test('a manager deletes the minutes created with a recording, which search and its chat then lose, and adds them again: generated anew, billed to the manager and not counted as an upload, and only once', async ({
  browser,
  mail,
}) => {
  test.setTimeout(300_000);
  const key = randomUUID().slice(0, 8);
  const fixture = await createRecordingAccessFixture(
    key,
    mail,
    test.info().outputPath('recording-summary-add-org.json'),
  );
  const { admin, member, team } = fixture;
  const manager = await openAs(browser, admin.api);
  try {
    await permitEmbeddingModel(admin.api);
    const [model] = await getEffectiveLanguageModels(admin.api);
    const modelReply = `${model.provider}::${model.name}`;
    // The member uploads the recording while allowed to manage it.
    await fixture.setUserRecordingPermissions([
      'manage_recordings',
      'manage_team_recordings',
    ]);
    const name = `Haushaltsausschuss ${key}`;
    const recording = await createRecording(member.api, {
      ownerType: 'team',
      teamId: team.id,
      name,
    });
    await uploadSearchableAudio(member.api, recording.id, {
      withSummary: true,
    });
    await fixture.setUserRecordingPermissions(['manage_recordings']);
    const createdId = await getCreatedSummaryId(admin.api, recording.id);
    const audioSourceId = (await findRecordingAudioSourceId(recording.id))!;
    const uploaderUsage = await findRecordingUsageModels(member.id);
    expect(uploaderUsage).toEqual([modelReply, modelReply]);
    expect(await findRecordingUploadCount(member.id)).toBe(1);

    // Before: search finds the minutes, and a chat about the recording has them.
    const found = await searchRecordingsInNewChat(manager.page, admin.api, {
      search: { recordingIds: [recording.id] },
    });
    await expect(found.answer).toContainText(`${name} (summary)`);
    const thread = await requestThreadCreation(admin.api, {
      modelId: (await getEffectiveDefaultModel(admin.api))!.id,
      origin: { kind: 'recording', recordingId: recording.id },
    });
    const { id: threadId } = (await thread.json()) as { id: string };
    await manager.page.goto(`/chats/${threadId}`);
    await sendMessage(manager.page, 'E2E quote recording speakers');
    await expect(
      manager.page.getByTestId('assistant-message').last(),
    ).toContainText(modelReply);

    // With recordings off, neither route exists and the minutes stay.
    expect(
      [
        (
          await requestRecordingSummaryDeletion(
            admin.api,
            recording.id,
            createdId,
            disabledApiUrl,
          )
        ).status(),
        (
          await requestRecordingSummaryAddition(
            admin.api,
            recording.id,
            BUILT_IN_RECORDING_TEMPLATE_ID,
            disabledApiUrl,
          )
        ).status(),
      ],
    ).toEqual([404, 404]);
    expect(
      (
        await requestRecordingSummaryAddition(
          admin.api,
          recording.id,
          BUILT_IN_RECORDING_TEMPLATE_ID,
        )
      ).status(),
    ).toBe(409);

    await manager.page.goto(`/recordings/${recording.id}`);
    await manager.page.getByTestId('recording-tab-summary').click();
    await expect(
      manager.page.getByTestId('recording-summary-card'),
    ).toHaveAttribute('data-summary-id', createdId);
    await manager.page.getByTestId('recording-summary-delete').click();
    await manager.page.getByTestId('confirmation-confirm').click();
    await expect(
      manager.page.getByTestId('recording-summary-empty'),
    ).toBeVisible();
    // Every index entry left of the audio belongs to the transcript: no set,
    // summary chunk or orphaned summary entry remains.
    const audioRows = await findRecordingAudioRows(recording.id);
    expect(audioRows?.summaryIndexEntries).toBe(0);
    expect(await countRecordingSummaryRows(recording.id, audioSourceId)).toBe(
      audioRows?.indexEntries,
    );

    // After: search finds only the transcript, and the chat has no minutes.
    const lost = await searchRecordingsInNewChat(manager.page, admin.api, {
      search: { recordingIds: [recording.id] },
    });
    await expect(lost.answer).toContainText(`${name} (transcript)`);
    await expect(lost.answer).not.toContainText(`${name} (summary)`);
    await manager.page.goto(`/chats/${threadId}`);
    const answers = manager.page.getByTestId('assistant-message');
    await expect(answers).toHaveCount(1);
    await sendMessage(manager.page, 'E2E quote recording speakers');
    await expect(answers).toHaveCount(2);
    await expect(answers.last()).toContainText('recording-speakers::');
    await expect(answers.last()).not.toContainText(modelReply);

    // Added again, the minutes are written anew in one paid call billed to
    // the manager, who has uploaded nothing.
    await manager.page.goto(`/recordings/${recording.id}`);
    await manager.page.getByTestId('recording-tab-summary').click();
    await manager.page.getByTestId('recording-summary-add').click();
    await manager.page
      .locator(
        `[data-testid="recording-summary-add-template"][data-template-id="${BUILT_IN_RECORDING_TEMPLATE_ID}"]`,
      )
      .click();
    const card = manager.page.getByTestId('recording-summary-card');
    await expect(card).toHaveAttribute(
      'data-summary-status',
      'ready',
      SUMMARY_TIMEOUT,
    );
    const [added] = (await getRecording(admin.api, recording.id)).summaries;
    expect(added.id).not.toBe(createdId);
    await expect(card).toHaveAttribute('data-summary-id', added.id);
    await expect(
      manager.page.getByTestId('recording-summary-content'),
    ).toContainText(modelReply);
    expect(await findRecordingUsageModels(admin.id)).toEqual([modelReply]);
    expect(await findRecordingUsageModels(member.id)).toEqual(uploaderUsage);
    expect(await findRecordingUploadCount(admin.id)).toBeNull();
    expect(await findRecordingUploadCount(member.id)).toBe(1);
    expect(await getRecording(admin.api, recording.id)).toMatchObject({
      name,
      status: 'ready',
      summaries: [{ id: added.id, builtInTemplate: true, status: 'ready' }],
    });

    const searchable = await searchRecordingsInNewChat(
      manager.page,
      admin.api,
      { search: { recordingIds: [recording.id] } },
    );
    await expect(searchable.answer).toContainText(`${name} (summary)`);
    expect(
      (
        await requestRecordingSummaryAddition(
          admin.api,
          recording.id,
          BUILT_IN_RECORDING_TEMPLATE_ID,
        )
      ).status(),
    ).toBe(409);
  } finally {
    await manager.context.close();
    await fixture.dispose();
  }
});
