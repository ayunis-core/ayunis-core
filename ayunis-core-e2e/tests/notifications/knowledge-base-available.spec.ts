import { randomUUID } from "node:crypto";
import type { APIRequestContext } from "@playwright/test";
import { test, expect } from "../../src/fixtures/test";
import { generatedApi } from "../../src/clients/api/generated-api";
import { listNotifications } from "../../src/clients/api/notifications.client";
import {
  addTeamMember,
  bulkAddTeamMembers,
  createTeam,
} from "../../src/clients/api/teams.client";
import { findUserByEmail } from "../../src/clients/api/users.client";
import { createMemberSession } from "../../src/factories/user.factory";
import {
  inboxItem,
  unreadNotificationsTab,
} from "../../src/flows/notifications.flow";

const knowledgeBaseHeadline = "Neue Wissenssammlung für Sie verfügbar";

/** The ids of the knowledge bases the user's notifications are about. */
async function notifiedKnowledgeBaseIds(api: APIRequestContext) {
  return (await listNotifications(api, "organization")).flatMap(
    ({ knowledgeBaseId }) => (knowledgeBaseId ? [knowledgeBaseId] : []),
  );
}

async function teamNotificationCount(api: APIRequestContext, teamId: string) {
  return (await listNotifications(api, "organization")).filter(
    (notification) => notification.teamId === teamId,
  ).length;
}

async function userIdOf(api: APIRequestContext, email: string) {
  const user = await findUserByEmail(api, email);
  if (!user) throw new Error(`User ${email} was not found`);
  return user.id;
}

function createKnowledgeBase(
  api: APIRequestContext,
  name: string,
  owner: { ownerType: "org" } | { ownerType: "team"; teamId: string },
) {
  return generatedApi.knowledgeBasesControllerCreate(
    { ...owner, name, description: "Geltende Satzungen der Gemeinde" },
    { api },
  );
}

test("members learn from their inbox that a knowledge base was made available to them, and lose the notice with their access", async ({
  api,
  org,
  browser,
  mail,
}) => {
  const key = randomUUID().slice(0, 8);
  const teamMember = await createMemberSession(api, mail, `kb-team-${key}`);
  const outsider = await createMemberSession(api, mail, `kb-outsider-${key}`);
  const context = await browser.newContext({
    storageState: await teamMember.api.storageState(),
  });
  try {
    const team = await createTeam(api, `Bauamt ${key}`);
    // The admin joins too, so they may create a knowledge base for the team.
    await bulkAddTeamMembers(api, team.id, [
      teamMember.member.id,
      await userIdOf(api, org.admin.email),
    ]);

    const orgKnowledgeBase = await createKnowledgeBase(
      api,
      `Satzungen und Verordnungen ${key}`,
      { ownerType: "org" },
    );

    expect(await notifiedKnowledgeBaseIds(teamMember.api)).toEqual([
      orgKnowledgeBase.id,
    ]);
    expect(await notifiedKnowledgeBaseIds(outsider.api)).toEqual([
      orgKnowledgeBase.id,
    ]);
    // The admin who created it is not notified.
    expect(await notifiedKnowledgeBaseIds(api)).toEqual([]);

    const page = await context.newPage();
    await page.goto("/chat");
    await expect(unreadNotificationsTab(page, "organization")).toBeVisible();
    await page.goto("/inbox?type=organization");
    await inboxItem(page, knowledgeBaseHeadline).click();
    await expect(page.getByTestId("notification-detail-subheadline")).toHaveText(
      orgKnowledgeBase.name,
    );
    await page.getByTestId("notification-open-knowledge-base").click();
    await expect(page).toHaveURL(
      new RegExp(`/knowledge-bases/${orgKnowledgeBase.id}$`),
    );
    await expect(
      page.getByTestId("knowledge-base-detail-owner-badge"),
    ).toBeVisible();

    const teamKnowledgeBase = await createKnowledgeBase(
      api,
      `Bauanträge ${key}`,
      { ownerType: "team", teamId: team.id },
    );

    expect((await notifiedKnowledgeBaseIds(teamMember.api)).sort()).toEqual(
      [orgKnowledgeBase.id, teamKnowledgeBase.id].sort(),
    );
    // Someone outside the team cannot read it, so they hear nothing.
    expect(await notifiedKnowledgeBaseIds(outsider.api)).toEqual([
      orgKnowledgeBase.id,
    ]);

    // Leaving the team takes the notice about its knowledge base along.
    await generatedApi.teamMembersControllerRemoveTeamMember(
      team.id,
      teamMember.member.id,
      { api },
    );
    expect(await notifiedKnowledgeBaseIds(teamMember.api)).toEqual([
      orgKnowledgeBase.id,
    ]);

    // Coming back is announced once, by the team notification.
    await addTeamMember(api, team.id, teamMember.member.id);
    expect(await teamNotificationCount(teamMember.api, team.id)).toBe(1);
    expect(await notifiedKnowledgeBaseIds(teamMember.api)).toEqual([
      orgKnowledgeBase.id,
    ]);

    await generatedApi.knowledgeBasesControllerDelete(orgKnowledgeBase.id, {
      api,
    });
    expect(await notifiedKnowledgeBaseIds(teamMember.api)).toEqual([]);
    expect(await notifiedKnowledgeBaseIds(outsider.api)).toEqual([]);
  } finally {
    await context.close();
    await teamMember.api.dispose();
    await outsider.api.dispose();
  }
});
