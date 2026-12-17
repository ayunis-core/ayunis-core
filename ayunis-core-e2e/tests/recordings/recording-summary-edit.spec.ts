import { randomUUID } from 'node:crypto';
import { permitEmbeddingModel } from '../../src/clients/api/models.client';
import {
  createRecording,
  getRecording,
  getCreatedSummaryId,
  getRecordingSummary,
  requestRecordingSummaryEdit,
  uploadRecordingAudio,
} from '../../src/clients/api/recordings.client';
import { findRecordingAudioRows } from '../../src/clients/database.client';
import { createSilentWav } from '../../src/factories/audio.factory';
import { createRecordingAccessFixture } from '../../src/factories/recording-access.factory';
import { test, expect } from '../../src/fixtures/test';

test('a manager edits the summary of a team recording, which replaces its search index; a reader of the team cannot edit it but reads the edited text', async ({
  browser,
  mail,
}) => {
  test.setTimeout(180_000);
  const key = randomUUID().slice(0, 8);
  const fixture = await createRecordingAccessFixture(
    key,
    mail,
    test.info().outputPath('recording-summary-edit-org.json'),
  );
  const { admin, member, team } = fixture;
  await permitEmbeddingModel(admin.api);
  const contexts = await Promise.all(
    [admin, member].map(({ storageState }) =>
      browser.newContext({ storageState }),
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
        async () => (await getRecording(admin.api, recording.id)).summaries[0]?.status,
        { timeout: 60_000 },
      )
      .toBe('ready');
    const summaryId = await getCreatedSummaryId(admin.api, recording.id);
    const generated = await getRecordingSummary(
      admin.api,
      recording.id,
      summaryId,
    );
    const edited = `## Beschlüsse ${key}\n\nDer Radweg an der Hauptstraße wird gebaut.`;

    // A member who may only read the team's recordings cannot edit.
    await memberPage.goto(`/recordings/${recording.id}`);
    await expect(memberPage.getByTestId('recording-summary-card')).toHaveAttribute(
      'data-summary-status',
      'ready',
    );
    await expect(memberPage.getByTestId('recording-summary-edit')).toHaveCount(0);
    expect(
      (
        await requestRecordingSummaryEdit(
          member.api,
          recording.id,
          summaryId,
          edited,
        )
      ).status(),
    ).toBe(403);
    expect(
      await getRecordingSummary(member.api, recording.id, summaryId),
    ).toBe(generated);

    // The manager edits it in the dialog.
    await adminPage.goto(`/recordings/${recording.id}`);
    await adminPage.getByTestId('recording-summary-edit').click();
    await expect(
      adminPage.getByTestId('recording-summary-edit-content'),
    ).toHaveValue(generated);
    await adminPage.getByTestId('recording-summary-edit-content').fill(edited);
    await adminPage.getByTestId('recording-summary-edit-save').click();
    await expect(
      adminPage.getByTestId('recording-summary-edit-dialog'),
    ).toHaveCount(0);
    await expect(adminPage.getByTestId('recording-summary-content')).toContainText(
      `Beschlüsse ${key}`,
    );

    // Readers get the edited text, and search finds only the edited text.
    expect(
      await getRecordingSummary(member.api, recording.id, summaryId),
    ).toBe(edited);
    const rows = await findRecordingAudioRows(recording.id);
    expect(rows?.summaryIndexContents).toEqual([edited]);
    expect(rows?.indexEntries).toBeGreaterThan(0);
  } finally {
    await Promise.all(contexts.map((context) => context.close()));
    await fixture.dispose();
  }
});
