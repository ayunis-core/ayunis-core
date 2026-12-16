import { randomUUID } from 'node:crypto';
import type { Page } from '@playwright/test';
import { generatedApi } from '../../src/clients/api/generated-api';
import { permitEmbeddingModel } from '../../src/clients/api/models.client';
import {
  createRecordingTemplate,
  requestRecordingTemplateDeletion,
  requestRecordingTemplateUpdate,
} from '../../src/clients/api/recording-templates.client';
import {
  createRecording,
  getRecording,
  getRecordingSummary,
  requestRecordingSummaryAddition,
} from '../../src/clients/api/recordings.client';
import {
  addTeamMember,
  createTeam,
  requestTeamMemberRemoval,
} from '../../src/clients/api/teams.client';
import type { RecordingSummaryStateDto } from '../../src/clients/generated/ayunisCoreAPI.schemas';
import { createRecordingAccessFixture } from '../../src/factories/recording-access.factory';
import { uploadSearchableAudio } from '../../src/flows/recording-search.flow';
import { test, expect } from '../../src/fixtures/test';

const SUMMARY_TIMEOUT = { timeout: 60_000 };

// The mock model ends minutes from a stored template with the first line of
// its instructions, which tells the sets apart.
const AGENDA = 'Gliedere nach Tagesordnungspunkten.';
const DECISIONS = 'Halte jeden Beschluss mit dem Abstimmungsergebnis fest.';

async function addFromSwitcher(page: Page, templateId: string): Promise<void> {
  await page.getByTestId('recording-summary-switcher').click();
  await page.getByTestId('recording-summary-switcher-add').click();
  await page
    .locator(
      `[data-testid="recording-summary-add-template"][data-template-id="${templateId}"]`,
    )
    .click();
}

/** Waits until the minutes from the template are generated and shown. */
async function untilShown(
  page: Page,
  api: Parameters<typeof getRecording>[0],
  recordingId: string,
  templateId: string,
): Promise<RecordingSummaryStateDto> {
  await expect
    .poll(
      async () => (await setOf(api, recordingId, templateId))?.status,
      SUMMARY_TIMEOUT,
    )
    .toBe('ready');
  const shown = (await setOf(api, recordingId, templateId))!;
  const card = page.getByTestId('recording-summary-card');
  await expect(card).toHaveAttribute('data-summary-id', shown.id);
  await expect(card).toHaveAttribute(
    'data-summary-status',
    'ready',
    SUMMARY_TIMEOUT,
  );
  return shown;
}

async function setOf(
  api: Parameters<typeof getRecording>[0],
  recordingId: string,
  templateId: string,
): Promise<RecordingSummaryStateDto | undefined> {
  const { summaries } = await getRecording(api, recordingId);
  return summaries.find((summary) => summary.templateId === templateId);
}

test('a manager adds minutes from a readable template beside the built-in ones, once while they exist and again after deleting them, readers see both without changing them, and the template can change or go without touching them', async ({
  browser,
  mail,
}) => {
  test.setTimeout(300_000);
  const key = randomUUID().slice(0, 8);
  const fixture = await createRecordingAccessFixture(
    key,
    mail,
    test.info().outputPath('recording-summary-templates-org.json'),
  );
  const { admin, member, outsider, team } = fixture;
  const contexts = await Promise.all(
    [admin, member].map(({ storageState }) =>
      browser.newContext({ storageState }),
    ),
  );
  const [adminPage, memberPage] = await Promise.all(
    contexts.map((context) => context.newPage()),
  );

  try {
    await permitEmbeddingModel(admin.api);
    const recording = await createRecording(admin.api, {
      ownerType: 'team',
      teamId: team.id,
      name: `Gemeinderat ${key}`,
    });
    await uploadSearchableAudio(admin.api, recording.id, {
      withSummary: true,
    });
    const council = await createRecordingTemplate(admin.api, {
      ownerType: 'team',
      teamId: team.id,
      name: `Ratsprotokoll ${key}`,
      instructions: AGENDA,
    });

    // Templates the manager cannot use: another person's, one of a team the
    // manager has left, and a workspace's for a recording outside it.
    const outsiders = await createRecordingTemplate(outsider.api, {
      ownerType: 'personal',
      name: `Notizen ${key}`,
      instructions: AGENDA,
    });
    const zoning = await createTeam(admin.api, `Bauamt ${key}`);
    await addTeamMember(admin.api, zoning.id, outsider.id);
    await addTeamMember(admin.api, zoning.id, admin.id);
    const zoningTemplate = await createRecordingTemplate(admin.api, {
      ownerType: 'team',
      teamId: zoning.id,
      name: `Bauprotokoll ${key}`,
      instructions: AGENDA,
    });
    expect(
      (await requestTeamMemberRemoval(admin.api, zoning.id, admin.id)).ok(),
    ).toBe(true);
    const workspace = await generatedApi.workspacesControllerCreate(
      { name: `Haushalt ${key}`, icon: 'building-2' },
      { api: admin.api },
    );
    const budgetTemplate = await createRecordingTemplate(admin.api, {
      ownerType: 'workspace',
      workspaceId: workspace.id,
      name: `Haushaltsrunde ${key}`,
      instructions: AGENDA,
    });
    const addStatus = async (
      api: typeof admin.api,
      templateId: string,
    ): Promise<number> =>
      (
        await requestRecordingSummaryAddition(api, recording.id, templateId)
      ).status();
    expect(await addStatus(admin.api, outsiders.id)).toBe(404);
    expect(await addStatus(admin.api, zoningTemplate.id)).toBe(404);
    expect(await addStatus(admin.api, budgetTemplate.id)).toBe(400);
    // The member reads the recording and the team template, but manages
    // neither.
    expect(await addStatus(member.api, council.id)).toBe(403);
    expect((await getRecording(admin.api, recording.id)).summaries).toHaveLength(
      1,
    );

    // The manager adds the team template's minutes on the recording's page.
    await adminPage.goto(`/recordings/${recording.id}`);
    await adminPage.getByTestId('recording-tab-summary').click();
    await addFromSwitcher(adminPage, council.id);
    const added = await untilShown(
      adminPage,
      admin.api,
      recording.id,
      council.id,
    );
    expect(added).toMatchObject({
      builtInTemplate: false,
      templateName: `Ratsprotokoll ${key}`,
      status: 'ready',
    });
    await expect(
      adminPage.getByTestId('recording-summary-content'),
    ).toContainText(AGENDA);
    await expect(adminPage.getByTestId('recording-summary-switcher')).toContainText(
      `Ratsprotokoll ${key}`,
    );
    expect(await addStatus(admin.api, council.id)).toBe(409);
    await adminPage.getByTestId('recording-summary-switcher').click();
    await adminPage.getByTestId('recording-summary-switcher-add').click();
    await expect(
      adminPage.locator(
        `[data-testid="recording-summary-add-template"][data-template-id="${council.id}"]`,
      ),
    ).toHaveAttribute('data-disabled', '');
    await adminPage.keyboard.press('Escape');

    // The member sees both sets but cannot add, edit or delete minutes.
    await memberPage.goto(`/recordings/${recording.id}`);
    await memberPage.getByTestId('recording-tab-summary').click();
    await memberPage.getByTestId('recording-summary-switcher').click();
    const items = memberPage.getByTestId('recording-summary-switcher-item');
    await expect(items).toHaveCount(2);
    await expect(items.last()).toContainText(`Ratsprotokoll ${key}`);
    await expect(
      memberPage.getByTestId('recording-summary-switcher-add'),
    ).toHaveCount(0);
    await items.last().click();
    await expect(
      memberPage.getByTestId('recording-summary-content'),
    ).toContainText(AGENDA);
    for (const control of [
      'recording-summary-edit',
      'recording-summary-delete',
      'recording-summary-retry',
    ]) {
      await expect(memberPage.getByTestId(control)).toHaveCount(0);
    }

    // Editing the template leaves the minutes and their label alone; to use
    // the new version, the manager deletes the minutes and adds them again.
    expect(
      (
        await requestRecordingTemplateUpdate(admin.api, council.id, {
          name: `Beschlussprotokoll ${key}`,
          instructions: DECISIONS,
        })
      ).status(),
    ).toBe(200);
    expect(await setOf(admin.api, recording.id, council.id)).toMatchObject({
      id: added.id,
      templateName: `Ratsprotokoll ${key}`,
    });
    expect(
      await getRecordingSummary(admin.api, recording.id, added.id),
    ).toContain(AGENDA);
    await adminPage.reload();
    await adminPage.getByTestId('recording-tab-summary').click();
    await adminPage.getByTestId('recording-summary-switcher').click();
    await adminPage
      .locator(
        `[data-testid="recording-summary-switcher-item"][data-summary-id="${added.id}"]`,
      )
      .click();
    await adminPage.getByTestId('recording-summary-delete').click();
    await adminPage.getByTestId('confirmation-confirm').click();
    await expect
      .poll(async () => setOf(admin.api, recording.id, council.id))
      .toBeUndefined();
    await addFromSwitcher(adminPage, council.id);
    const again = await untilShown(
      adminPage,
      admin.api,
      recording.id,
      council.id,
    );
    expect(again.id).not.toBe(added.id);
    expect(again.templateName).toBe(`Beschlussprotokoll ${key}`);
    await expect(
      adminPage.getByTestId('recording-summary-content'),
    ).toContainText(DECISIONS);

    // Deleting the template keeps the minutes with their label.
    expect(
      (await requestRecordingTemplateDeletion(admin.api, council.id)).status(),
    ).toBe(204);
    const { summaries } = await getRecording(admin.api, recording.id);
    expect(summaries).toHaveLength(2);
    expect(summaries[0]).toMatchObject({ builtInTemplate: true });
    expect(summaries[1]).toMatchObject({
      id: again.id,
      builtInTemplate: false,
      templateName: `Beschlussprotokoll ${key}`,
      status: 'ready',
    });
    expect(summaries[1].templateId).toBeUndefined();
  } finally {
    await Promise.all(contexts.map((context) => context.close()));
    await fixture.dispose();
  }
});
