import { randomUUID } from 'node:crypto';
import type { APIRequestContext, Page } from '@playwright/test';
import { generatedApi } from '../../src/clients/api/generated-api';
import { permitEmbeddingModel } from '../../src/clients/api/models.client';
import {
  createRecordingTemplate,
  setRecordingTemplateDefault,
} from '../../src/clients/api/recording-templates.client';
import {
  createRecording,
  getCreatedSummaryId,
  getRecording,
  getRecordingSpeakers,
  getRecordingSummary,
  requestRecordingUpload,
  requestRecordingUploadWithBody,
  uploadRecordingAudio,
} from '../../src/clients/api/recordings.client';
import { addTeamMember } from '../../src/clients/api/teams.client';
import { findRecordingUploadCount } from '../../src/clients/database.client';
import { countRecordingUploadSessions } from '../../src/clients/recording-uploads.database.client';
import { createSilentWav } from '../../src/factories/audio.factory';
import { createRecordingAccessFixture } from '../../src/factories/recording-access.factory';
import { test, expect } from '../../src/fixtures/test';

const SUMMARY_TIMEOUT = { timeout: 90_000 };
// The mock model starts every summary with this title line and ends minutes
// from a stored template with the first line of its instructions.
const MOCK_TITLE = 'Sitzung des Gemeinderats';
const AGENDA = 'Gliedere nach Tagesordnungspunkten.';
const DECISIONS = 'Halte jeden Beschluss mit dem Abstimmungsergebnis fest.';
const BUDGET = 'Nur Beschlüsse mit Beträgen.';
// In a file named with this marker, the transcription contract server has
// speaker_0 (Speaker 1) introduce themselves as Anna Weber.
const SPEAKER_INTRODUCTION_MARKER = 'speaker-introduction';
const AUDIO = { fileName: 'sitzung.mp3', mimeType: 'audio/mpeg', fileSize: 4096 };

function audio(name: string) {
  return {
    name: `${name}.wav`,
    mimeType: 'audio/wav',
    buffer: createSilentWav(5),
  };
}

async function untilCreatedMinutesReady(
  api: APIRequestContext,
  recordingId: string,
) {
  await expect
    .poll(
      async () => (await getRecording(api, recordingId)).summaries[0]?.status,
      SUMMARY_TIMEOUT,
    )
    .toBe('ready');
  return getRecording(api, recordingId);
}

async function chooseTemplate(page: Page, templateId: string) {
  await page.getByTestId('recording-template-select').click();
  await page
    .locator(
      `[data-testid="recording-template-select-option"][data-template-id="${templateId}"]`,
    )
    .click();
}

test('the template travels with the upload: refused before anything is reserved or charged unless the uploader may use it, and the first minutes come from it with an AI name and speaker suggestions', async ({
  mail,
}) => {
  test.setTimeout(240_000);
  const key = randomUUID().slice(0, 8);
  const fixture = await createRecordingAccessFixture(
    key,
    mail,
    test.info().outputPath('recording-template-at-upload-org.json'),
  );
  const { admin, member, outsider, team } = fixture;
  try {
    await permitEmbeddingModel(admin.api);
    const council = await createRecordingTemplate(admin.api, {
      ownerType: 'team',
      teamId: team.id,
      name: `Ratsprotokoll ${key}`,
      instructions: AGENDA,
    });
    const workspace = await generatedApi.workspacesControllerCreate(
      { name: `Haushalt ${key}`, icon: 'building-2' },
      { api: admin.api },
    );
    const budget = await createRecordingTemplate(admin.api, {
      ownerType: 'workspace',
      workspaceId: workspace.id,
      name: `Haushaltsrunde ${key}`,
      instructions: BUDGET,
    });

    // Without a template, and with a workspace's template for a meeting
    // outside that workspace, the upload is refused.
    const adminRecording = await createRecording(admin.api, {
      ownerType: 'personal',
      name: `Notizen ${key}`,
    });
    expect(
      (
        await requestRecordingUploadWithBody(admin.api, adminRecording.id, AUDIO)
      ).status(),
    ).toBe(400);
    const outsideWorkspace = await requestRecordingUpload(
      admin.api,
      adminRecording.id,
      { ...AUDIO, templateId: budget.id },
    );
    expect(outsideWorkspace.status()).toBe(400);
    expect(await outsideWorkspace.json()).toMatchObject({
      code: 'RECORDING_TEMPLATE_NOT_USABLE',
    });
    expect(await countRecordingUploadSessions(adminRecording.id)).toBe(0);

    // An organization member outside the team cannot use its template:
    // nothing is reserved and the upload limit is not charged.
    const outsiderRecording = await createRecording(outsider.api, {
      ownerType: 'personal',
      name: `Sprechstunde ${key}`,
    });
    const denied = await requestRecordingUpload(
      outsider.api,
      outsiderRecording.id,
      { ...AUDIO, templateId: council.id },
    );
    expect(denied.status()).toBe(404);
    expect(await denied.json()).toMatchObject({
      code: 'RECORDING_TEMPLATE_NOT_FOUND',
    });
    expect(await countRecordingUploadSessions(outsiderRecording.id)).toBe(0);
    expect(await findRecordingUploadCount(outsider.id)).toBeNull();

    // Once in the team, they can.
    await addTeamMember(admin.api, team.id, outsider.id);
    const allowed = await requestRecordingUpload(
      outsider.api,
      outsiderRecording.id,
      { ...AUDIO, templateId: council.id },
    );
    expect(allowed.status()).toBe(201);
    expect(await countRecordingUploadSessions(outsiderRecording.id)).toBe(1);
    expect(await findRecordingUploadCount(outsider.id)).toBe(1);

    // A team member's meeting gets its first minutes from the team template,
    // its name from them and the speaker names the transcript states.
    const recording = await createRecording(member.api, {
      ownerType: 'personal',
    });
    await uploadRecordingAudio(
      member.api,
      recording.id,
      audio(`gemeinderat-${SPEAKER_INTRODUCTION_MARKER}-${key}`),
      { templateId: council.id },
    );
    const ready = await untilCreatedMinutesReady(member.api, recording.id);
    expect(ready.name).toBe(MOCK_TITLE);
    expect(ready.summaries).toHaveLength(1);
    expect(ready.summaries[0]).toMatchObject({
      builtInTemplate: false,
      templateId: council.id,
      templateName: `Ratsprotokoll ${key}`,
    });
    expect(
      await getRecordingSummary(
        member.api,
        recording.id,
        await getCreatedSummaryId(member.api, recording.id),
      ),
    ).toContain(AGENDA);
    const { transcript } = await getRecordingSpeakers(member.api, recording.id);
    expect(transcript[0]).toMatchObject({
      label: 'speaker_0',
      name: 'Anna Weber',
      suggested: true,
    });
  } finally {
    await fixture.dispose();
  }
});

test("the create dialog preselects the owner's default, else the organisation's, follows the owner until the user picks a template and sends the picked one", async ({
  browser,
  mail,
}) => {
  test.setTimeout(240_000);
  const key = randomUUID().slice(0, 8);
  const fixture = await createRecordingAccessFixture(
    key,
    mail,
    test.info().outputPath('recording-template-at-upload-dialog-org.json'),
  );
  const { admin, team } = fixture;
  const context = await browser.newContext({
    storageState: admin.storageState,
  });
  try {
    await permitEmbeddingModel(admin.api);
    const notes = await createRecordingTemplate(admin.api, {
      ownerType: 'personal',
      name: `Notizen ${key}`,
      instructions: DECISIONS,
    });
    const orgMinutes = await createRecordingTemplate(admin.api, {
      ownerType: 'org',
      name: `Verwaltung ${key}`,
      instructions: DECISIONS,
    });
    const council = await createRecordingTemplate(admin.api, {
      ownerType: 'team',
      teamId: team.id,
      name: `Ratsprotokoll ${key}`,
      instructions: AGENDA,
    });
    await setRecordingTemplateDefault(admin.api, {
      ownerType: 'personal',
      templateId: notes.id,
    });
    await setRecordingTemplateDefault(admin.api, {
      ownerType: 'org',
      templateId: orgMinutes.id,
    });

    const page = await context.newPage();
    await page.goto('/recordings');
    await page.getByTestId('recording-create').first().click();
    const select = page.getByTestId('recording-template-select');
    await expect(select).toHaveAttribute('data-template-id', notes.id);

    // The team has no default of its own: the organisation's applies.
    await page.getByTestId('recording-create-owner').click();
    await page.getByTestId(`recording-create-owner-option-team:${team.id}`).click();
    await expect(select).toHaveAttribute('data-template-id', orgMinutes.id);

    // A picked template stays when the owner changes.
    await chooseTemplate(page, council.id);
    await page.getByTestId('recording-create-owner').click();
    await page.getByTestId('recording-create-owner-option-org').click();
    await expect(select).toHaveAttribute('data-template-id', council.id);

    await page
      .getByTestId('recording-create-audio')
      .setInputFiles(audio(`rat-${key}`));
    await page.getByTestId('create-entity-submit').click();
    await expect(page.getByTestId('recording-page')).toBeVisible();
    const recordingId = new URL(page.url()).pathname.split('/').pop()!;

    const ready = await untilCreatedMinutesReady(admin.api, recordingId);
    expect(ready).toMatchObject({ ownerType: 'org' });
    expect(ready.summaries[0]).toMatchObject({
      templateId: council.id,
      templateName: `Ratsprotokoll ${key}`,
    });
    await page.getByTestId('recording-tab-summary').click();
    await expect(page.getByTestId('recording-summary-content')).toContainText(
      AGENDA,
    );
  } finally {
    await context.close();
    await fixture.dispose();
  }
});

test("audio added later on a workspace meeting's page starts with the workspace's default template, and the picker leads to the workspace's templates", async ({
  browser,
  mail,
}) => {
  test.setTimeout(240_000);
  const key = randomUUID().slice(0, 8);
  const fixture = await createRecordingAccessFixture(
    key,
    mail,
    test.info().outputPath('recording-template-at-upload-workspace-org.json'),
  );
  const { admin } = fixture;
  const context = await browser.newContext({
    storageState: admin.storageState,
  });
  try {
    await permitEmbeddingModel(admin.api);
    const workspace = await generatedApi.workspacesControllerCreate(
      { name: `Haushalt ${key}`, icon: 'building-2' },
      { api: admin.api },
    );
    const budget = await createRecordingTemplate(admin.api, {
      ownerType: 'workspace',
      workspaceId: workspace.id,
      name: `Haushaltsrunde ${key}`,
      instructions: BUDGET,
    });
    await setRecordingTemplateDefault(admin.api, {
      ownerType: 'workspace',
      workspaceId: workspace.id,
      templateId: budget.id,
    });
    const recording = await createRecording(admin.api, {
      ownerType: 'workspace',
      workspaceId: workspace.id,
      name: `Haushaltsrunde März ${key}`,
    });

    const page = await context.newPage();
    await page.goto(`/recordings/${recording.id}`);
    await page.getByTestId('recording-tab-summary').click();
    const select = page.getByTestId('recording-template-select');
    await expect(select).toHaveAttribute('data-template-id', budget.id);
    await page
      .getByTestId('recording-audio-input')
      .setInputFiles(audio(`haushalt-${key}`));

    const ready = await untilCreatedMinutesReady(admin.api, recording.id);
    expect(ready.summaries[0]).toMatchObject({
      templateId: budget.id,
      templateName: `Haushaltsrunde ${key}`,
    });
    await expect(page.getByTestId('recording-summary-content')).toContainText(
      BUDGET,
      SUMMARY_TIMEOUT,
    );

    const other = await createRecording(admin.api, {
      ownerType: 'workspace',
      workspaceId: workspace.id,
    });
    await page.goto(`/recordings/${other.id}`);
    await page.getByTestId('recording-tab-summary').click();
    await page.getByTestId('recording-template-select').click();
    await page.getByTestId('recording-template-select-manage').click();
    await expect(page).toHaveURL(
      new RegExp(`/workspaces/${workspace.id}/recordings/templates$`),
    );
  } finally {
    await context.close();
    await fixture.dispose();
  }
});
