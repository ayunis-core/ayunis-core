import { randomUUID } from "node:crypto";
import type { APIRequestContext, Page } from "@playwright/test";
import { test, expect } from "../../src/fixtures/test";
import { generatedApi } from "../../src/clients/api/generated-api";
import { createCustomIntegration } from "../../src/clients/api/integrations.client";
import { listNotifications } from "../../src/clients/api/notifications.client";
import {
  bulkAddTeamMembers,
  createTeam,
  setTeamMemberRole,
} from "../../src/clients/api/teams.client";
import { findUserByEmail } from "../../src/clients/api/users.client";
import { createMemberSession } from "../../src/factories/user.factory";
import {
  inboxItem,
  unreadNotificationsTab,
} from "../../src/flows/notifications.flow";

const skillHeadline = "Neue Fähigkeit für Sie verfügbar";
const teamHeadline = "Sie wurden zu einem Team hinzugefügt";
const integrationHeadline = "Neue Integration für Sie verfügbar";

interface Targets {
  skillIds: string[];
  teamId: string;
  mcpIntegrationId: string;
}

/** The organization notifications linking to one of the targets. */
async function notificationsAbout(api: APIRequestContext, targets: Targets) {
  return (await listNotifications(api, "organization")).filter(
    ({ skillId, teamId, mcpIntegrationId }) =>
      (skillId && targets.skillIds.includes(skillId)) ||
      teamId === targets.teamId ||
      mcpIntegrationId === targets.mcpIntegrationId,
  );
}

function createSkill(
  api: APIRequestContext,
  name: string,
  owner: { ownerType: "org" } | { ownerType: "team"; teamId: string },
) {
  return generatedApi.skillsControllerCreate(
    {
      ...owner,
      name,
      shortDescription: "Drafts replies to recurring citizen requests",
      instructions: "Draft a short, friendly reply to the citizen request.",
    },
    { api },
  );
}

async function userIdOf(api: APIRequestContext, email: string) {
  const user = await findUserByEmail(api, email);
  if (!user) throw new Error(`User ${email} was not found`);
  return user.id;
}

async function openFromInbox(page: Page, headline: string) {
  await page.goto("/inbox");
  await inboxItem(page, headline).click();
}

test("a member finds the organization's changes that affect them in their inbox and opens each from there", async ({
  api,
  org,
  browser,
  mail,
  echoMcpServer,
}) => {
  const key = randomUUID().slice(0, 8);
  const member = await createMemberSession(api, mail, `org-changes-${key}`);
  const context = await browser.newContext({
    storageState: await member.api.storageState(),
  });
  try {
    const orgSkill = await createSkill(api, `Bürgerbriefe ${key}`, {
      ownerType: "org",
    });
    const team = await createTeam(api, `Bauamt ${key}`);
    // The admin joins too, so they may create a skill for the team later.
    await bulkAddTeamMembers(api, team.id, [
      member.member.id,
      await userIdOf(api, org.admin.email),
    ]);
    const integration = await createCustomIntegration(api, {
      name: `Ratsinformationssystem ${key}`,
      serverUrl: echoMcpServer.url,
      configSchema: {
        authType: "CUSTOM",
        orgFields: [],
        userFields: [
          {
            key: "personalToken",
            label: "Persönliches Token",
            type: "secret",
            headerName: "Authorization",
            prefix: "Bearer ",
            required: true,
          },
        ],
      },
      orgConfigValues: {},
    });
    const targets: Targets = {
      skillIds: [orgSkill.id],
      teamId: team.id,
      mcpIntegrationId: integration.id,
    };

    expect(await notificationsAbout(member.api, targets)).toHaveLength(3);
    // The admin who made the changes is not notified.
    expect(await notificationsAbout(api, targets)).toEqual([]);

    const page = await context.newPage();
    await page.goto("/chat");
    await expect(unreadNotificationsTab(page, "organization")).toBeVisible();

    await openFromInbox(page, skillHeadline);
    await page.getByTestId("notification-open-skill").click();
    await expect(page).toHaveURL(new RegExp(`/skills/${orgSkill.id}$`));
    await expect(page.getByTestId("skill-detail-owner-badge")).toBeVisible();

    await openFromInbox(page, integrationHeadline);
    await page.getByTestId("notification-open-integrations").click();
    await expect(page).toHaveURL(/\/settings\/integrations$/);
    await expect(
      page.getByTestId(`integration-configure-${integration.id}`),
    ).toBeVisible();

    // A plain member could not open the team page, so they get no button.
    await openFromInbox(page, teamHeadline);
    await expect(page.getByTestId("notification-detail-subheadline")).toHaveText(
      team.name,
    );
    await expect(page.getByTestId("notification-open-team")).toHaveCount(0);

    await setTeamMemberRole(api, team.id, member.member.id, "admin");
    await page.reload();
    await page.getByTestId("notification-open-team").click();
    await expect(page).toHaveURL(
      new RegExp(`/admin-settings/teams/${team.id}$`),
    );
    await expect(page.getByTestId("team-members-add")).toBeVisible();

    const teamSkill = await createSkill(api, `Bauanträge ${key}`, {
      ownerType: "team",
      teamId: team.id,
    });
    targets.skillIds.push(teamSkill.id);
    expect(await notificationsAbout(member.api, targets)).toHaveLength(4);

    // Leaving the team takes the notifications about it and its skills along.
    await generatedApi.teamMembersControllerRemoveTeamMember(
      team.id,
      member.member.id,
      { api },
    );
    expect(
      (await notificationsAbout(member.api, targets)).map(
        ({ skillId, mcpIntegrationId }) => skillId ?? mcpIntegrationId,
      ),
    ).toEqual(expect.arrayContaining([orgSkill.id, integration.id]));
    expect(await notificationsAbout(member.api, targets)).toHaveLength(2);

    await generatedApi.mcpIntegrationsControllerDelete(integration.id, { api });
    await generatedApi.skillsControllerDelete(orgSkill.id, { api });
    expect(await notificationsAbout(member.api, targets)).toEqual([]);
  } finally {
    await context.close();
    await member.api.dispose();
  }
});
