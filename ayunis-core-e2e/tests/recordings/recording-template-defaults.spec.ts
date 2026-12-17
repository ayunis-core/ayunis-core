import { randomUUID } from 'node:crypto';
import type { APIRequestContext } from '@playwright/test';
import {
  BUILT_IN_RECORDING_TEMPLATE_ID,
  createRecordingTemplate,
  getEffectiveRecordingTemplateId,
  listRecordingTemplateDefaults,
  requestEffectiveRecordingTemplate,
  requestRecordingTemplateDefaultChange,
  requestRecordingTemplateDefaultClear,
  requestRecordingTemplateDeletion,
} from '../../src/clients/api/recording-templates.client';
import { generatedApi } from '../../src/clients/api/generated-api';
import type { CreateRecordingTemplateDto } from '../../src/clients/generated/ayunisCoreAPI.schemas';
import { addTeamMember, createTeam } from '../../src/clients/api/teams.client';
import { createRecordingAccessFixture } from '../../src/factories/recording-access.factory';
import { test, expect } from '../../src/fixtures/test';

const INSTRUCTIONS = 'Abschnitte: Tagesordnung, Beschlüsse, Aufgaben.';

test('team and personal defaults follow the meeting permissions and fall back to the organisation’s, then the built-in template', async ({
  browser,
  mail,
}) => {
  test.setTimeout(180_000);
  const key = randomUUID().slice(0, 8);
  const fixture = await createRecordingAccessFixture(
    key,
    mail,
    test.info().outputPath('recording-template-defaults-org.json'),
  );
  const { admin, member, outsider, team } = fixture;
  const teamOwner = { ownerType: 'team' as const, teamId: team.id };
  const template = (
    api: APIRequestContext,
    name: string,
    owner: Omit<CreateRecordingTemplateDto, 'name' | 'instructions'>,
  ) =>
    createRecordingTemplate(api, {
      ...owner,
      name: `${name} ${key}`,
      instructions: INSTRUCTIONS,
    });
  const teamTemplate = await template(admin.api, 'Ratsprotokoll', teamOwner);
  const orgTemplate = await template(admin.api, 'Verwaltung', {
    ownerType: 'org',
  });
  const context = await browser.newContext({
    storageState: admin.storageState,
  });
  const adminPage = await context.newPage();

  try {
    // Nothing set: every owner starts with the built-in template.
    expect(await getEffectiveRecordingTemplateId(member.api, teamOwner)).toBe(
      BUILT_IN_RECORDING_TEMPLATE_ID,
    );

    // Without manage_team_recordings a team member cannot set the team's
    // default, and an organization member outside the team cannot reach it.
    const setTeamDefault = { ...teamOwner, templateId: teamTemplate.id };
    expect(
      (await requestRecordingTemplateDefaultChange(member.api, setTeamDefault))
        .status(),
    ).toBe(403);
    expect(
      (await requestRecordingTemplateDefaultClear(member.api, teamOwner))
        .status(),
    ).toBe(403);
    expect(
      (await requestRecordingTemplateDefaultChange(outsider.api, setTeamDefault))
        .status(),
    ).toBe(404);
    expect(
      (await requestEffectiveRecordingTemplate(outsider.api, teamOwner))
        .status(),
    ).toBe(404);

    // The admin sets it from the team template's menu; the template is then
    // badged as the team's default, and the built-in one stays the
    // organisation's.
    await adminPage.goto('/recordings/templates');
    const teamTemplateItem = adminPage
      .getByTestId(`recording-templates-section-team-${team.id}`)
      .getByTestId(`recording-template-${teamTemplate.id}`);
    const teamDefaultBadge = adminPage.getByTestId(
      `recording-template-default-badge-team-${team.id}`,
    );
    const orgDefaultBadge = adminPage
      .getByTestId(`recording-template-${BUILT_IN_RECORDING_TEMPLATE_ID}`)
      .getByTestId('recording-template-default-badge-org');
    await expect(orgDefaultBadge).toBeVisible();
    await expect(teamDefaultBadge).toHaveCount(0);
    await teamTemplateItem
      .getByTestId(`recording-template-menu-${teamTemplate.id}`)
      .click();
    await adminPage
      .getByTestId(`recording-template-set-default-team-${team.id}`)
      .click();
    await expect(
      teamTemplateItem.getByTestId(
        `recording-template-default-badge-team-${team.id}`,
      ),
    ).toBeVisible();
    await expect(teamDefaultBadge).toHaveCount(1);
    await expect(orgDefaultBadge).toBeVisible();
    expect(await getEffectiveRecordingTemplateId(member.api, teamOwner)).toBe(
      teamTemplate.id,
    );

    // With the team permission the member manages the team's default.
    await fixture.setUserRecordingPermissions([
      'manage_recordings',
      'manage_team_recordings',
    ]);
    expect(
      (
        await requestRecordingTemplateDefaultChange(member.api, {
          ...teamOwner,
          templateId: orgTemplate.id,
        })
      ).status(),
    ).toBe(204);
    expect(await getEffectiveRecordingTemplateId(member.api, teamOwner)).toBe(
      orgTemplate.id,
    );

    // Templates the owner may not default to are refused.
    const personalTemplate = await template(admin.api, 'Notizen', {
      ownerType: 'personal',
    });
    const otherTeam = await createTeam(admin.api, `Haushalt ${key}`);
    await addTeamMember(admin.api, otherTeam.id, admin.id);
    const otherTeamTemplate = await template(admin.api, 'Haushalt', {
      ownerType: 'team',
      teamId: otherTeam.id,
    });
    const workspace = await generatedApi.workspacesControllerCreate(
      { name: `Klausur ${key}`, icon: 'building-2' },
      { api: admin.api },
    );
    const workspaceTemplate = await template(admin.api, 'Klausur', {
      ownerType: 'workspace',
      workspaceId: workspace.id,
    });
    for (const refused of [
      { ...teamOwner, templateId: personalTemplate.id },
      { ...teamOwner, templateId: otherTeamTemplate.id },
      { ...teamOwner, templateId: workspaceTemplate.id },
      { ownerType: 'org' as const, templateId: workspaceTemplate.id },
      { ownerType: 'org' as const, templateId: teamTemplate.id },
      { ownerType: 'personal' as const, templateId: workspaceTemplate.id },
    ]) {
      const response = await requestRecordingTemplateDefaultChange(
        admin.api,
        refused,
      );
      expect(response.status(), JSON.stringify(refused)).toBe(400);
    }

    // A personal default on a team template applies while the member reads
    // it; after leaving the team the organisation's default applies.
    await fixture.setUserRecordingPermissions(['manage_recordings']);
    await generatedApi.recordingTemplateDefaultsControllerSet(
      { ownerType: 'org', templateId: orgTemplate.id },
      { api: admin.api },
    );
    await generatedApi.recordingTemplateDefaultsControllerSet(
      { ownerType: 'personal', templateId: teamTemplate.id },
      { api: member.api },
    );
    const personal = { ownerType: 'personal' as const };
    expect(await getEffectiveRecordingTemplateId(member.api, personal)).toBe(
      teamTemplate.id,
    );
    await generatedApi.teamMembersControllerRemoveTeamMember(
      team.id,
      member.id,
      { api: admin.api },
    );
    expect(await getEffectiveRecordingTemplateId(member.api, personal)).toBe(
      orgTemplate.id,
    );
    expect(await listRecordingTemplateDefaults(member.api)).toEqual([
      expect.objectContaining({
        ownerType: 'org',
        template: expect.objectContaining({ id: orgTemplate.id }),
      }),
    ]);

    // Deleting the organisation's default leaves the built-in template.
    expect(
      (await requestRecordingTemplateDeletion(admin.api, orgTemplate.id))
        .status(),
    ).toBe(204);
    expect(await getEffectiveRecordingTemplateId(member.api, personal)).toBe(
      BUILT_IN_RECORDING_TEMPLATE_ID,
    );
  } finally {
    await context.close();
    await fixture.dispose();
  }
});

test('a workspace’s managers choose its default among its own, the organisation’s and the built-in template', async ({
  browser,
  mail,
}) => {
  test.setTimeout(150_000);
  const key = randomUUID().slice(0, 8);
  const fixture = await createRecordingAccessFixture(
    key,
    mail,
    test.info().outputPath('recording-template-defaults-workspace-org.json'),
  );
  const { admin, member, outsider } = fixture;
  const [workspace, otherWorkspace] = await Promise.all(
    ['Haushalt', 'Bauamt'].map((name) =>
      generatedApi.workspacesControllerCreate(
        { name: `${name} ${key}`, icon: 'building-2' },
        { api: admin.api },
      ),
    ),
  );
  await generatedApi.workspaceMembersControllerAdd(
    workspace.id,
    { userIds: [member.id], role: 'user' },
    { api: admin.api },
  );
  const workspaceOwner = {
    ownerType: 'workspace' as const,
    workspaceId: workspace.id,
  };
  const [workspaceTemplate, otherWorkspaceTemplate, orgTemplate] =
    await Promise.all([
      createRecordingTemplate(admin.api, {
        ...workspaceOwner,
        name: `Haushaltsklausur ${key}`,
        instructions: INSTRUCTIONS,
      }),
      createRecordingTemplate(admin.api, {
        ownerType: 'workspace',
        workspaceId: otherWorkspace.id,
        name: `Bauamt ${key}`,
        instructions: INSTRUCTIONS,
      }),
      createRecordingTemplate(admin.api, {
        ownerType: 'org',
        name: `Verwaltung ${key}`,
        instructions: INSTRUCTIONS,
      }),
    ]);
  await generatedApi.recordingTemplateDefaultsControllerSet(
    { ownerType: 'org', templateId: orgTemplate.id },
    { api: admin.api },
  );
  const context = await browser.newContext({
    storageState: admin.storageState,
  });
  const adminPage = await context.newPage();

  try {
    // A reader of the workspace cannot set its default, an outsider cannot
    // reach it, and another workspace's template is refused.
    const setWorkspaceDefault = {
      ...workspaceOwner,
      templateId: workspaceTemplate.id,
    };
    expect(
      (
        await requestRecordingTemplateDefaultChange(
          member.api,
          setWorkspaceDefault,
        )
      ).status(),
    ).toBe(403);
    expect(
      (
        await requestRecordingTemplateDefaultChange(
          outsider.api,
          setWorkspaceDefault,
        )
      ).status(),
    ).toBe(404);
    expect(
      (
        await requestRecordingTemplateDefaultChange(admin.api, {
          ...workspaceOwner,
          templateId: otherWorkspaceTemplate.id,
        })
      ).status(),
    ).toBe(400);
    expect(
      await getEffectiveRecordingTemplateId(member.api, workspaceOwner),
    ).toBe(orgTemplate.id);

    // The admin picks the built-in template, then the workspace's own one,
    // then returns to the organisation's default.
    await adminPage.goto(`/workspaces/${workspace.id}/recordings/templates`);
    const select = adminPage.getByTestId('recording-template-default-select');
    for (const templateId of [
      BUILT_IN_RECORDING_TEMPLATE_ID,
      workspaceTemplate.id,
    ]) {
      await select.click();
      await adminPage
        .getByTestId(`recording-template-default-select-option-${templateId}`)
        .click();
      await expect
        .poll(() =>
          getEffectiveRecordingTemplateId(member.api, workspaceOwner),
        )
        .toBe(templateId);
    }
    await select.click();
    await adminPage
      .getByTestId('recording-template-default-select-option-org-default')
      .click();
    await expect
      .poll(() => getEffectiveRecordingTemplateId(member.api, workspaceOwner))
      .toBe(orgTemplate.id);

    // As a workspace manager the member sets it.
    await generatedApi.workspaceMembersControllerUpdateRole(
      workspace.id,
      member.id,
      { role: 'manager' },
      { api: admin.api },
    );
    expect(
      (
        await requestRecordingTemplateDefaultChange(
          member.api,
          setWorkspaceDefault,
        )
      ).status(),
    ).toBe(204);
    expect(
      await getEffectiveRecordingTemplateId(member.api, workspaceOwner),
    ).toBe(workspaceTemplate.id);
  } finally {
    await context.close();
    await fixture.dispose();
  }
});
