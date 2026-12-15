import { randomUUID } from 'node:crypto';
import type { Page } from '@playwright/test';
import {
  BUILT_IN_RECORDING_TEMPLATE_ID,
  createRecordingTemplate,
  getRecordingTemplate,
  listRecordingTemplateIds,
  requestRecordingTemplate,
  requestRecordingTemplateCreation,
  requestRecordingTemplateDeletion,
  requestRecordingTemplates,
  requestRecordingTemplateUpdate,
} from '../../src/clients/api/recording-templates.client';
import { generatedApi } from '../../src/clients/api/generated-api';
import { createRecordingAccessFixture } from '../../src/factories/recording-access.factory';
import { test, expect } from '../../src/fixtures/test';

const INSTRUCTIONS =
  'Abschnitte: Tagesordnungspunkte, Beschlüsse mit Abstimmungsergebnis, Aufgaben.';

function templateIdOf(page: Page): string {
  return new URL(page.url()).pathname.split('/').pop()!;
}

async function expectReadOnly(page: Page): Promise<void> {
  await expect(page.getByTestId('entity-form-name')).toBeDisabled();
  await expect(page.getByTestId('entity-form-instructions')).toBeDisabled();
  await expect(page.getByTestId('recording-template-save')).toHaveCount(0);
  await expect(page.getByTestId('recording-template-delete')).toHaveCount(0);
}

test('templates are managed from the Meetings page: the built-in one is read-only, team templates follow the team permission and personal ones stay private', async ({
  api,
  browser,
  mail,
}) => {
  test.setTimeout(180_000);
  const key = randomUUID().slice(0, 8);
  const fixture = await createRecordingAccessFixture(
    key,
    mail,
    test.info().outputPath('recording-templates-org.json'),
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
    // The button is there while the Meetings page is still empty.
    await adminPage.goto('/recordings');
    await expect(adminPage.getByTestId('recordings-empty-state')).toBeVisible();
    await adminPage.getByTestId('recording-templates-manage').click();
    await expect(adminPage).toHaveURL(/\/recordings\/templates$/);

    // The built-in template is listed first and can be read, not changed.
    await adminPage
      .getByTestId('recording-templates-section-builtIn')
      .getByTestId(`recording-template-${BUILT_IN_RECORDING_TEMPLATE_ID}`)
      .click();
    await expect(
      adminPage.getByTestId('recording-template-owner-badge'),
    ).toHaveAttribute('data-owner-type', 'builtIn');
    await expectReadOnly(adminPage);
    for (const denied of [
      requestRecordingTemplateUpdate(admin.api, BUILT_IN_RECORDING_TEMPLATE_ID, {
        name: 'Geändert',
        instructions: INSTRUCTIONS,
      }),
      requestRecordingTemplateDeletion(admin.api, BUILT_IN_RECORDING_TEMPLATE_ID),
    ]) {
      expect((await denied).status()).toBe(403);
    }

    // Copying it gives a team template with the built-in instructions.
    await adminPage.getByTestId('recording-template-copy').click();
    await adminPage.getByTestId('recording-template-create-owner').click();
    await adminPage
      .getByTestId(`recording-template-create-owner-option-team:${team.id}`)
      .click();
    // The page behind the dialog has its own name field.
    const adminCopy = adminPage.getByRole('dialog');
    await expect(adminCopy.getByTestId('entity-form-name')).toHaveValue(
      /\S \(\S+\)$/,
    );
    await adminCopy.getByTestId('entity-form-name').fill(`Ratsprotokoll ${key}`);
    await adminCopy.getByTestId('create-entity-submit').click();
    await expect(
      adminPage.getByTestId('recording-template-owner-badge'),
    ).toHaveAttribute('data-owner-type', 'team');
    const teamTemplateId = templateIdOf(adminPage);
    const copied = await getRecordingTemplate(admin.api, teamTemplateId);
    expect(copied).toMatchObject({ ownerType: 'team', teamId: team.id });
    expect(copied.instructions).toMatch(/Gegenstand/);

    await adminPage.getByTestId('entity-form-instructions').fill(INSTRUCTIONS);
    await adminPage.getByTestId('recording-template-save').click();
    await expect
      .poll(async () => (await getRecordingTemplate(admin.api, teamTemplateId)).instructions)
      .toBe(INSTRUCTIONS);

    // An organization member outside the team and a user of another
    // organization cannot see it.
    expect(await listRecordingTemplateIds(outsider.api)).not.toContain(
      teamTemplateId,
    );
    expect(
      (await requestRecordingTemplate(outsider.api, teamTemplateId)).status(),
    ).toBe(404);
    expect((await requestRecordingTemplate(api, teamTemplateId)).status()).toBe(
      404,
    );

    // A team member without manage_team_recordings reads and copies it, but
    // cannot change or delete it, nor create team or org templates.
    await memberPage.goto('/recordings/templates');
    await memberPage
      .getByTestId(`recording-templates-section-team-${team.id}`)
      .getByTestId(`recording-template-${teamTemplateId}`)
      .click();
    await expectReadOnly(memberPage);
    expect(
      (
        await requestRecordingTemplateUpdate(member.api, teamTemplateId, {
          name: 'Geändert',
          instructions: INSTRUCTIONS,
        })
      ).status(),
    ).toBe(403);
    expect(
      (await requestRecordingTemplateDeletion(member.api, teamTemplateId)).status(),
    ).toBe(403);
    for (const owner of [
      { ownerType: 'team' as const, teamId: team.id },
      { ownerType: 'org' as const },
    ]) {
      const denied = await requestRecordingTemplateCreation(member.api, {
        ...owner,
        name: `Nicht erlaubt ${key}`,
        instructions: INSTRUCTIONS,
      });
      expect(denied.status()).toBe(403);
    }

    await memberPage.getByTestId('recording-template-copy').click();
    await expect(
      memberPage.getByTestId('recording-template-create-owner'),
    ).toHaveCount(0);
    const memberCopy = memberPage.getByRole('dialog');
    await memberCopy.getByTestId('entity-form-name').fill(`Eigenes ${key}`);
    await memberCopy.getByTestId('create-entity-submit').click();
    await expect(memberPage).not.toHaveURL(new RegExp(teamTemplateId));
    await expect(memberPage.getByTestId('recording-template-save')).toBeVisible();
    const personalTemplateId = templateIdOf(memberPage);
    expect(
      await getRecordingTemplate(member.api, personalTemplateId),
    ).toMatchObject({ ownerType: 'personal', instructions: INSTRUCTIONS });

    // The copy is the member's alone.
    expect(await listRecordingTemplateIds(admin.api)).not.toContain(
      personalTemplateId,
    );
    expect(
      (await requestRecordingTemplate(admin.api, personalTemplateId)).status(),
    ).toBe(404);

    // With the team permission the member manages the team template.
    await fixture.setUserRecordingPermissions([
      'manage_recordings',
      'manage_team_recordings',
    ]);
    expect(
      (
        await requestRecordingTemplateUpdate(member.api, teamTemplateId, {
          name: `Ratsprotokoll ${key}`,
          instructions: `${INSTRUCTIONS} Förmliche Sprache.`,
        })
      ).status(),
    ).toBe(200);

    // Organization templates take manage_org_recordings; every member reads them.
    await fixture.setUserRecordingPermissions([
      'manage_recordings',
      'manage_org_recordings',
    ]);
    const orgTemplate = await createRecordingTemplate(member.api, {
      ownerType: 'org',
      name: `Organisation ${key}`,
      instructions: INSTRUCTIONS,
    });
    expect(await listRecordingTemplateIds(outsider.api)).toContain(
      orgTemplate.id,
    );
    expect(
      (
        await requestRecordingTemplateUpdate(outsider.api, orgTemplate.id, {
          name: 'Geändert',
          instructions: INSTRUCTIONS,
        })
      ).status(),
    ).toBe(200);

    // Personal templates take manage_recordings; reading does not.
    await fixture.setUserRecordingPermissions([]);
    expect(
      (
        await requestRecordingTemplateCreation(member.api, {
          ownerType: 'personal',
          name: `Ohne Recht ${key}`,
          instructions: INSTRUCTIONS,
        })
      ).status(),
    ).toBe(403);
    expect(
      (await requestRecordingTemplate(member.api, teamTemplateId)).status(),
    ).toBe(200);
    await fixture.setUserRecordingPermissions(['manage_recordings']);
    expect(
      (
        await requestRecordingTemplateCreation(member.api, {
          ownerType: 'personal',
          name: `Mit Recht ${key}`,
          instructions: INSTRUCTIONS,
        })
      ).status(),
    ).toBe(201);

    // The admin deletes the team template.
    await adminPage.goto(`/recordings/templates/${teamTemplateId}`);
    await adminPage.getByTestId('recording-template-delete').click();
    await adminPage.getByTestId('confirmation-confirm').click();
    await expect(adminPage).toHaveURL(/\/recordings\/templates$/);
    expect(
      (await requestRecordingTemplate(admin.api, teamTemplateId)).status(),
    ).toBe(404);
  } finally {
    await Promise.all(contexts.map((context) => context.close()));
    await fixture.dispose();
  }
});

test('workspace templates are managed in the workspace and stay inside it', async ({
  browser,
  mail,
}) => {
  test.setTimeout(150_000);
  const key = randomUUID().slice(0, 8);
  const fixture = await createRecordingAccessFixture(
    key,
    mail,
    test.info().outputPath('recording-templates-workspace-org.json'),
  );
  const { admin, member, outsider } = fixture;
  const workspace = await generatedApi.workspacesControllerCreate(
    { name: `Haushalt ${key}`, icon: 'building-2' },
    { api: admin.api },
  );
  await generatedApi.workspaceMembersControllerAdd(
    workspace.id,
    { userIds: [member.id], role: 'user' },
    { api: admin.api },
  );
  const workspaceScope = {
    ownerType: 'workspace' as const,
    workspaceId: workspace.id,
  };
  const contexts = await Promise.all(
    [admin, member].map(({ storageState }) =>
      browser.newContext({ storageState }),
    ),
  );
  const [adminPage, memberPage] = await Promise.all(
    contexts.map((context) => context.newPage()),
  );

  try {
    // Without write access to the workspace nobody creates its templates.
    for (const [principal, status] of [
      [member, 403],
      [outsider, 404],
    ] as const) {
      const denied = await requestRecordingTemplateCreation(principal.api, {
        ...workspaceScope,
        name: `Nicht erlaubt ${key}`,
        instructions: INSTRUCTIONS,
      });
      expect(denied.status()).toBe(status);
    }

    // The workspace's Meetings tab opens its templates, without the
    // built-in one.
    await adminPage.goto(`/workspaces/${workspace.id}?tab=recordings`);
    await adminPage.getByTestId('recording-templates-manage').click();
    await expect(adminPage).toHaveURL(
      new RegExp(`/workspaces/${workspace.id}/recordings/templates$`),
    );
    await expect(adminPage.getByTestId('recording-templates-empty')).toBeVisible();
    await expect(
      adminPage.getByTestId(`recording-template-${BUILT_IN_RECORDING_TEMPLATE_ID}`),
    ).toHaveCount(0);
    await adminPage.getByTestId('recording-template-create').click();
    await adminPage.getByTestId('entity-form-name').fill(`Haushaltsklausur ${key}`);
    await adminPage.getByTestId('entity-form-instructions').fill(INSTRUCTIONS);
    await adminPage.getByTestId('create-entity-submit').click();
    await expect(adminPage).toHaveURL(
      new RegExp(`/workspaces/${workspace.id}/recordings/templates/[0-9a-f-]+$`),
    );
    const templateId = templateIdOf(adminPage);
    expect(await getRecordingTemplate(admin.api, templateId)).toMatchObject({
      ownerType: 'workspace',
      workspaceId: workspace.id,
    });

    // It is listed only in its workspace; opening it from the Meetings
    // page leads there.
    expect(await listRecordingTemplateIds(admin.api)).not.toContain(templateId);
    await adminPage.goto(`/recordings/templates/${templateId}`);
    await expect(adminPage).toHaveURL(
      new RegExp(`/workspaces/${workspace.id}/recordings/templates/${templateId}$`),
    );

    // Outside the workspace it does not exist.
    expect(
      (await requestRecordingTemplate(outsider.api, templateId)).status(),
    ).toBe(404);
    expect(
      (await requestRecordingTemplates(outsider.api, workspaceScope)).status(),
    ).toBe(404);

    // A workspace member who may only read sees and opens it read-only.
    await memberPage.goto(`/workspaces/${workspace.id}?tab=recordings`);
    await memberPage.getByTestId('recording-templates-manage').click();
    await memberPage.getByTestId(`recording-template-${templateId}`).click();
    await expectReadOnly(memberPage);
    await expect(memberPage.getByTestId('recording-template-copy')).toHaveCount(0);
    expect(
      (
        await requestRecordingTemplateUpdate(member.api, templateId, {
          name: 'Geändert',
          instructions: INSTRUCTIONS,
        })
      ).status(),
    ).toBe(403);

    // As a workspace manager the member manages it.
    await generatedApi.workspaceMembersControllerUpdateRole(
      workspace.id,
      member.id,
      { role: 'manager' },
      { api: admin.api },
    );
    expect(
      (
        await requestRecordingTemplateUpdate(member.api, templateId, {
          name: `Haushaltsklausur ${key}`,
          instructions: `${INSTRUCTIONS} Kurz.`,
        })
      ).status(),
    ).toBe(200);
  } finally {
    await Promise.all(contexts.map((context) => context.close()));
    await fixture.dispose();
  }
});
