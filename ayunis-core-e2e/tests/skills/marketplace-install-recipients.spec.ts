import { randomUUID } from "node:crypto";
import type { APIRequestContext, BrowserContext, Page } from "@playwright/test";
import { login } from "../../src/clients/api/auth.client";
import { generatedApi } from "../../src/clients/api/generated-api";
import { dismissWelcomeVideo } from "../../src/clients/api/onboarding.client";
import { setUserRolePermissions } from "../../src/clients/api/role-permissions.client";
import { addTeamMember, createTeam } from "../../src/clients/api/teams.client";
import type { MailcatcherClient } from "../../src/clients/mailcatcher.client";
import { createApiContext } from "../../src/factories/api-context.factory";
import { createOrg } from "../../src/factories/org.factory";
import { createUser } from "../../src/factories/user.factory";
import { test, expect } from "../../src/fixtures/test";

// Served by the Marketplace stand-in (src/servers/marketplace-mock.mjs).
const MARKETPLACE_SKILL = "e2e-sitzungsprotokoll";
const emptySession = { cookies: [], origins: [] };

interface Member {
  id: string;
  api: APIRequestContext;
}

async function signIn(
  adminApi: APIRequestContext,
  mail: MailcatcherClient,
  key: string,
): Promise<Member> {
  const user = await createUser(adminApi, mail, key);
  const api = await createApiContext(emptySession);
  await login(api, user.email, user.password);
  await dismissWelcomeVideo(api);
  return { id: user.id, api };
}

async function openInstallPage(page: Page): Promise<void> {
  const marketplaceConfig = page.waitForResponse((response) =>
    response.url().includes("/api/marketplace/config"),
  );
  await page.goto(`/install?skill=${MARKETPLACE_SKILL}`);
  await marketplaceConfig;
  await expect(page.getByTestId("install-skill-confirm")).toBeEnabled();
}

async function chooseOwner(page: Page, ownerKey: string): Promise<void> {
  await page.getByTestId("install-skill-owner").click();
  await page.getByTestId(`install-skill-owner-option-${ownerKey}`).click();
}

async function installedSkillIds(api: APIRequestContext): Promise<string[]> {
  const { data } = await generatedApi.skillsControllerFindAll(
    { ownerType: "personal" },
    { api },
  );
  return data
    .filter((skill) => skill.marketplaceIdentifier === MARKETPLACE_SKILL)
    .map((skill) => skill.id);
}

// Changes the USER role of its own organization, so it cannot affect the
// worker organization other specs share.
test("a member installs a Marketplace skill for their team once the role lets them share with teams", async ({
  browser,
  mail,
}) => {
  test.setTimeout(150_000);
  const key = randomUUID().slice(0, 8);
  const org = await createOrg(
    `install-recipients-${key}`,
    test.info().outputPath("install-recipients-org.json"),
  );
  const adminApi = await createApiContext(emptySession);
  await login(adminApi, org.admin.email, org.admin.password);
  const installer = await signIn(adminApi, mail, `installer-${key}`);
  const colleague = await signIn(adminApi, mail, `colleague-${key}`);
  const outsider = await signIn(adminApi, mail, `outsider-${key}`);
  const team = await createTeam(adminApi, `Bauamt ${key}`);
  await addTeamMember(adminApi, team.id, installer.id);
  await addTeamMember(adminApi, team.id, colleague.id);
  const teamOwner = { ownerType: "team" as const, teamId: team.id };
  const contexts: BrowserContext[] = [];
  const openPage = async (api: APIRequestContext): Promise<Page> => {
    const context = await browser.newContext({
      storageState: await api.storageState(),
    });
    contexts.push(context);
    return context.newPage();
  };
  try {
    await setUserRolePermissions(adminApi, [
      "install_marketplace_skills",
      "manage_skills",
    ]);

    await expect(
      generatedApi.skillsControllerInstallFromMarketplace(
        { identifier: MARKETPLACE_SKILL, ...teamOwner },
        { api: installer.api },
      ),
    ).rejects.toThrow(/\(HTTP 403\)/);
    expect(await installedSkillIds(colleague.api)).toEqual([]);
    const installerPage = await openPage(installer.api);
    await openInstallPage(installerPage);
    await expect(installerPage.getByTestId("install-skill-owner")).toHaveCount(
      0,
    );

    await setUserRolePermissions(adminApi, [
      "install_marketplace_skills",
      "manage_skills",
      "share_skills_with_teams",
    ]);

    await openInstallPage(installerPage);
    await installerPage.getByTestId("install-skill-owner").click();
    await expect(
      installerPage.getByTestId("install-skill-owner-option-org"),
    ).toHaveCount(0);
    await installerPage
      .getByTestId(`install-skill-owner-option-team:${team.id}`)
      .click();
    await installerPage.getByTestId("install-skill-confirm").click();
    await expect(installerPage).toHaveURL(/\/skills\/[0-9a-f-]{36}$/);
    await expect(
      installerPage.getByTestId("skill-detail-owner-badge"),
    ).toHaveAttribute("data-owner-type", "team");
    const skillId = new URL(installerPage.url()).pathname.split("/").pop();

    const colleaguePage = await openPage(colleague.api);
    await colleaguePage.goto("/skills");
    await expect(colleaguePage.getByTestId(`skill-card-${skillId}`)).toBeVisible();

    const outsiderPage = await openPage(outsider.api);
    await outsiderPage.goto("/skills");
    await expect(
      outsiderPage.getByTestId("create-skill-menu").first(),
    ).toBeVisible();
    await expect(outsiderPage.getByTestId(`skill-card-${skillId}`)).toHaveCount(
      0,
    );
    await expect(
      generatedApi.skillsControllerInstallFromMarketplace(
        { identifier: MARKETPLACE_SKILL, ...teamOwner },
        { api: outsider.api },
      ),
    ).rejects.toThrow(/\(HTTP 403\)/);
  } finally {
    await Promise.all(contexts.map((context) => context.close()));
    await Promise.all(
      [adminApi, installer.api, colleague.api, outsider.api].map((api) =>
        api.dispose(),
      ),
    );
  }
});

test("a workspace manager installs a Marketplace skill into the workspace", async ({
  page,
  api,
  mail,
}) => {
  test.setTimeout(120_000);
  const key = randomUUID().slice(0, 8);
  const workspace = await generatedApi.workspacesControllerCreate(
    { name: `Gemeinderat ${key}`, icon: "building-2" },
    { api },
  );
  const member = await signIn(api, mail, `workspace-member-${key}`);
  try {
    await generatedApi.workspaceMembersControllerAdd(
      workspace.id,
      { userIds: [member.id], role: "user" },
      { api },
    );
    const workspaceOwner = {
      ownerType: "workspace" as const,
      workspaceId: workspace.id,
    };
    await expect(
      generatedApi.skillsControllerInstallFromMarketplace(
        { identifier: MARKETPLACE_SKILL, ...workspaceOwner },
        { api: member.api },
      ),
    ).rejects.toThrow(/\(HTTP 403\)/);

    await openInstallPage(page);
    await chooseOwner(page, `workspace:${workspace.id}`);
    await page.getByTestId("install-skill-confirm").click();
    await expect(page).toHaveURL(
      new RegExp(`/workspaces/${workspace.id}/skills/[0-9a-f-]{36}$`),
    );
    const skillId = new URL(page.url()).pathname.split("/").pop() ?? "";

    const skill = await generatedApi.skillsControllerFindOne(skillId, {
      api: member.api,
    });
    expect(skill).toMatchObject({
      ownerType: "workspace",
      workspaceId: workspace.id,
      marketplaceIdentifier: MARKETPLACE_SKILL,
    });
  } finally {
    await generatedApi.workspacesControllerRemove(workspace.id, { api });
    await member.api.dispose();
  }
});
