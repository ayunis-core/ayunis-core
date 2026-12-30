import { randomUUID } from "node:crypto";
import type { APIRequestContext } from "@playwright/test";
import { login } from "../../src/clients/api/auth.client";
import {
  createEnvironment,
  getEnvironment,
  requestEnvironment,
  requestEnvironmentRoutes,
  requestEnvironments,
} from "../../src/clients/api/environments.client";
import {
  createSuperAdminApiFor,
  setOrgFeatureFlag,
} from "../../src/clients/api/feature-flags.client";
import { requestFeatureToggles } from "../../src/clients/api/routines.client";
import {
  addTeamMember,
  createTeam,
  setTeamMemberRole,
} from "../../src/clients/api/teams.client";
import { SettableFeatureFlag } from "../../src/clients/generated/ayunisCoreAPI.schemas";
import { createApiContext } from "../../src/factories/api-context.factory";
import { createOrg } from "../../src/factories/org.factory";
import { createMemberSession } from "../../src/factories/user.factory";
import { expect, test } from "../../src/fixtures/test";

// Same database and frontend build, served by the backend that leaves
// FEATURE_REMOTE_ENVIRONMENTS_ENABLED unset, so the org settings decide (see
// .github/workflows/e2e-tests.yml). Each test changes only fresh orgs there.
const flagsBaseUrl =
  process.env.E2E_RECORDINGS_DISABLED_BASE_URL ?? "http://localhost:3003";
// Locally the dev frontend and backend listen on different ports.
const flagsApiUrl = process.env.E2E_RECORDINGS_DISABLED_API_URL ?? flagsBaseUrl;
const { remoteEnvironmentsEnabled: REMOTE_ENVIRONMENTS } = SettableFeatureFlag;

const statuses = async (responses: Promise<{ status(): number }[]>) =>
  (await responses).map((response) => response.status());

test("an org admin creates a remote environment, sees its install command once, assigns it and deletes it", async ({
  api,
  page,
}) => {
  const key = randomUUID().slice(0, 8);
  const team = await createTeam(api, `Hauptamt ${key}`);

  await page.goto("/admin-settings/integrations?tab=remote-environments");
  await page.getByTestId("environment-create-open").click();
  await page.getByTestId("environment-create-name").fill(`Ratsprotokolle ${key}`);
  await page
    .getByTestId("environment-create-description")
    .fill("Protokolle des Gemeinderats");
  await page.getByTestId("environment-create-submit").click();

  const tokenDialog = page.getByTestId("environment-setup-token-dialog");
  const firstToken = await tokenDialog
    .getByTestId("environment-setup-token")
    .innerText();
  expect(firstToken).toMatch(/^[\w-]{43}$/);
  await expect(
    tokenDialog.getByTestId("environment-install-command"),
  ).toContainText(`AYUNIS_SETUP_TOKEN=${firstToken}`);
  await tokenDialog.getByTestId("environment-setup-token-done").click();

  await expect(page).toHaveURL(/\/admin-settings\/integrations\/environments\//);
  const environmentId = page.url().split("/").at(-1) ?? "";
  await expect(page.getByTestId("environment-setup-token-status")).toHaveAttribute(
    "data-status",
    "active",
  );

  await page.getByTestId("environment-instructions").fill("Nur lesen.");
  await page
    .locator(`[data-testid="environment-team-checkbox"][data-team-name="${team.name}"]`)
    .click();
  await expect
    .poll(() => getEnvironment(api, environmentId))
    .toMatchObject({
      instructions: null,
      assignments: { organization: false, teamIds: [team.id] },
    });
  await expect(page.getByTestId("environment-instructions")).toHaveValue(
    "Nur lesen.",
  );
  await page.getByTestId("environment-save").click();
  await expect(page.getByTestId("environment-save")).toBeDisabled();
  await expect
    .poll(() => getEnvironment(api, environmentId))
    .toMatchObject({
      instructions: "Nur lesen.",
      assignments: { organization: false, teamIds: [team.id] },
    });

  await page.getByTestId("environment-new-setup-token").click();
  await expect(tokenDialog.getByTestId("environment-setup-token")).toHaveText(
    /^[\w-]{43}$/,
  );
  await expect(
    tokenDialog.getByTestId("environment-setup-token"),
  ).not.toHaveText(firstToken);
  await tokenDialog.getByTestId("environment-setup-token-done").click();
  await expect(tokenDialog).toHaveCount(0);

  await page.getByTestId("environment-delete").click();
  await page.getByTestId("confirmation-confirm").click();
  await expect(page).toHaveURL(/tab=remote-environments/);
  expect((await requestEnvironment(api, environmentId)).status()).toBe(404);
});

test("team admins and members can neither manage remote environments nor open their tab", async ({
  api,
  browser,
  mail,
}) => {
  test.setTimeout(120_000);
  const key = randomUUID().slice(0, 8);
  const team = await createTeam(api, `Bauamt ${key}`);
  const { environment } = await createEnvironment(api, `Bauakten ${key}`);
  const teamAdmin = await createMemberSession(api, mail, `env-lead-${key}`);
  const member = await createMemberSession(api, mail, `env-member-${key}`);
  await addTeamMember(api, team.id, teamAdmin.member.id);
  await addTeamMember(api, team.id, member.member.id);
  await setTeamMemberRole(api, team.id, teamAdmin.member.id, "admin");
  const context = await browser.newContext({
    storageState: await teamAdmin.api.storageState(),
  });
  try {
    for (const principal of [teamAdmin.api, member.api]) {
      expect(
        await statuses(requestEnvironmentRoutes(principal, environment.id)),
      ).toEqual([403, 403, 403, 403, 403, 403, 403]);
    }

    const teamAdminPage = await context.newPage();
    await teamAdminPage.goto(
      "/admin-settings/integrations?tab=remote-environments",
    );
    await expect(teamAdminPage).not.toHaveURL(/\/admin-settings\/integrations/);

    expect(await getEnvironment(api, environment.id)).toMatchObject({
      name: environment.name,
      confirmations: { fileChanges: false, commands: false, pluginTools: [] },
    });
  } finally {
    await context.close();
    await teamAdmin.api.dispose();
    await member.api.dispose();
  }
});

async function signedInOrg(
  name: string,
): Promise<{ orgId: string; api: APIRequestContext }> {
  const org = await createOrg(
    `env-flags-${name}-${randomUUID().slice(0, 8)}`,
    test.info().outputPath(`env-flags-${name}-org.json`),
  );
  const api = await createApiContext({ cookies: [], origins: [] });
  await login(api, org.admin.email, org.admin.password);
  return { orgId: org.orgId, api };
}

test.describe("with remote environments off", () => {
  test.use({ storageState: { cookies: [], origins: [] } });

  test("an org finds neither the tab nor the endpoints, and switching them on for it brings its environments back unchanged, for that org only", async ({
    browser,
  }) => {
    test.setTimeout(120_000);
    const superAdminApi = await createSuperAdminApiFor(flagsApiUrl);
    const orgA = await signedInOrg("a");
    const orgB = await signedInOrg("b");
    const context = await browser.newContext({
      storageState: await orgA.api.storageState(),
    });
    try {
      // Created through the main backend, which has the flag on.
      const { environment } = await createEnvironment(
        orgA.api,
        `Ratsprotokolle ${randomUUID().slice(0, 8)}`,
      );

      expect(await (await requestFeatureToggles(orgA.api, flagsApiUrl)).json())
        .toMatchObject({ remoteEnvironmentsEnabled: false });
      expect(
        await statuses(
          requestEnvironmentRoutes(orgA.api, environment.id, flagsApiUrl),
        ),
      ).toEqual([404, 404, 404, 404, 404, 404, 404]);

      const page = await context.newPage();
      await page.goto(
        `${flagsBaseUrl}/admin-settings/integrations?tab=remote-environments`,
      );
      await expect(page).toHaveURL(/\/admin-settings\/integrations\?tab=native$/);
      await expect(
        page.getByTestId("integrations-remote-environments-tab"),
      ).toHaveCount(0);

      await setOrgFeatureFlag(superAdminApi, orgA.orgId, REMOTE_ENVIRONMENTS, true);

      const listed = await requestEnvironments(orgA.api, flagsApiUrl);
      expect(listed.status()).toBe(200);
      expect(await listed.json()).toEqual([
        expect.objectContaining({
          id: environment.id,
          name: environment.name,
          setupTokenStatus: "active",
        }),
      ]);
      await page.goto(
        `${flagsBaseUrl}/admin-settings/integrations?tab=remote-environments`,
      );
      await expect(page.getByTestId("environment-row")).toHaveCount(1);
      expect((await requestEnvironments(orgB.api, flagsApiUrl)).status()).toBe(
        404,
      );
    } finally {
      await setOrgFeatureFlag(superAdminApi, orgA.orgId, REMOTE_ENVIRONMENTS, null);
      await context.close();
      await orgA.api.dispose();
      await orgB.api.dispose();
      await superAdminApi.dispose();
    }
  });
});
