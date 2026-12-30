import { randomUUID } from "node:crypto";
import { request as apiRequest } from "@playwright/test";
import type { APIRequestContext, Page } from "@playwright/test";
import {
  getAuthenticatedPrincipalId,
  login,
} from "../../src/clients/api/auth.client";
import {
  assignEnvironment,
  createEnvironment,
  deleteEnvironment,
  USE_SKILL_PROMPT,
  useSkillInNewChat,
} from "../../src/clients/api/environments.client";
import {
  createSuperAdminApiFor,
  setOrgFeatureFlag,
} from "../../src/clients/api/feature-flags.client";
import {
  createOrgSkill,
  createPersonalSkill,
  getSkill,
  requestSkillEnvironmentChange,
} from "../../src/clients/api/skills.client";
import { addTeamMember, createTeam } from "../../src/clients/api/teams.client";
import {
  connectFakeRunner,
  type FakeRunner,
  type RunnerManifest,
} from "../../src/clients/environment-runner.client";
import { findThreadEnvironmentId } from "../../src/clients/environments.database.client";
import { SettableFeatureFlag } from "../../src/clients/generated/ayunisCoreAPI.schemas";
import { createApiContext } from "../../src/factories/api-context.factory";
import { createOrg } from "../../src/factories/org.factory";
import { createMemberSession } from "../../src/factories/user.factory";
import { expect, test } from "../../src/fixtures/test";
import { startThread } from "../../src/flows/chat.flow";
import { chooseSkillEnvironment } from "../../src/flows/remote-environment.flow";

// "E2E use skill: <slug>" makes the mock model activate the skill and request
// the environment its activation result names, answering
// `skill-environment::requested=<result>::tools=<environment tools>` once the
// user decided, and `skill-environment::activated=<result>` when the result
// names no environment it may request
// (ayunis-core-backend/.../mock-skill-environment-response.ts).

const manifest: RunnerManifest = {
  capabilities: { files: "read-only", shell: false },
  tools: [{ name: "read" }],
  instructions: "# Ratsprotokolle\n\nProtokolle des Gemeinderats seit 2010.",
  skills: [],
  invalidItems: [],
};

const lastReply = (page: Page) =>
  page.getByTestId("assistant-message").last();

const skillSlug = (prefix: "org" | "user", name: string) =>
  `${prefix}__${name.toLowerCase().replaceAll(" ", "-")}`;

test("a skill that names an environment brings its confirmation card to a team member, while a colleague outside the team is told why it isn't requested until the team takes them in", async ({
  api,
  page,
  browser,
  mail,
  publicApi,
}) => {
  test.setTimeout(180_000);
  const key = randomUUID().slice(0, 8);
  const name = `Ratsprotokolle ${key}`;
  const team = await createTeam(api, `Hauptamt ${key}`);
  const member = await createMemberSession(api, mail, `skill-env-member-${key}`);
  const outsider = await createMemberSession(
    api,
    mail,
    `skill-env-outsider-${key}`,
  );
  await addTeamMember(api, team.id, await getAuthenticatedPrincipalId(api));
  await addTeamMember(api, team.id, member.member.id);
  const { environment, setupToken } = await createEnvironment(api, name);
  await assignEnvironment(api, environment.id, {
    organization: false,
    teamIds: [team.id],
  });
  const runner = await connectFakeRunner(publicApi, setupToken, manifest);
  const skill = await createOrgSkill(api, `Beschlusssuche ${key}`);
  const slug = skillSlug("org", skill.name);
  const memberContext = await browser.newContext({
    storageState: await member.api.storageState(),
  });
  const outsiderContext = await browser.newContext({
    storageState: await outsider.api.storageState(),
  });
  try {
    await chooseSkillEnvironment(page, skill.id, environment.id);
    expect((await getSkill(api, skill.id)).requiredEnvironmentId).toBe(
      environment.id,
    );

    const memberPage = await memberContext.newPage();
    const memberChat = await startThread(
      memberPage,
      `${USE_SKILL_PROMPT}${slug}`,
    );
    const card = memberPage.getByTestId("environment-request").last();
    await expect(card).toHaveAttribute("data-state", "pending");
    await expect(card.getByTestId("environment-request-name")).toHaveText(name);
    await card.getByTestId("tool-confirmation-confirm").click();
    await expect(lastReply(memberPage)).toContainText(
      `skill-environment::requested=The remote environment "${name}" is now attached to this chat.::tools=environment__read`,
    );
    expect(await findThreadEnvironmentId(memberChat)).toBe(environment.id);

    const outsiderPage = await outsiderContext.newPage();
    const outsiderChat = await startThread(
      outsiderPage,
      `${USE_SKILL_PROMPT}${slug}`,
    );
    await expect(lastReply(outsiderPage)).toContainText(
      "skill-environment::activated=Search the council minutes",
    );
    await expect(lastReply(outsiderPage)).toContainText(
      "a remote environment the user may not use",
    );
    await expect(lastReply(outsiderPage)).not.toContainText(name);
    await expect(outsiderPage.getByTestId("environment-request")).toHaveCount(
      0,
    );
    expect(await findThreadEnvironmentId(outsiderChat)).toBeNull();

    await addTeamMember(api, team.id, outsider.member.id);

    await startThread(outsiderPage, `${USE_SKILL_PROMPT}${slug}`);
    await expect(
      outsiderPage.getByTestId("environment-request").last(),
    ).toHaveAttribute("data-state", "pending");
  } finally {
    runner.stop();
    await memberContext.close();
    await outsiderContext.close();
    await member.api.dispose();
    await outsider.api.dispose();
  }
});

test("deleting the environment clears it from the skill", async ({
  api,
}) => {
  const key = randomUUID().slice(0, 8);
  const { environment } = await createEnvironment(api, `Bauakten ${key}`);
  await assignEnvironment(api, environment.id, {
    organization: true,
    teamIds: [],
  });
  const skill = await createPersonalSkill(api, `Bauaktensuche ${key}`);
  const saved = await requestSkillEnvironmentChange(
    api,
    skill,
    environment.id,
  );
  expect(saved.status()).toBe(200);

  await deleteEnvironment(api, environment.id);

  expect((await getSkill(api, skill.id)).requiredEnvironmentId).toBeNull();
});

// Same database, served by the backend that leaves
// FEATURE_REMOTE_ENVIRONMENTS_ENABLED unset, so the org settings decide (see
// .github/workflows/e2e-tests.yml). Runners connect to the backend whose chats
// use them, since online status lives in the API process.
const flagsBaseUrl =
  process.env.E2E_RECORDINGS_DISABLED_BASE_URL ?? "http://localhost:3003";
const flagsApiUrl = process.env.E2E_RECORDINGS_DISABLED_API_URL ?? flagsBaseUrl;

test.describe("with remote environments switched off for the org", () => {
  test.use({ storageState: { cookies: [], origins: [] } });

  test("the skill editor hides the field and activation works as before, keeping the chosen environment", async ({
    browser,
  }) => {
    test.setTimeout(120_000);
    const superAdminApi = await createSuperAdminApiFor(flagsApiUrl);
    const org = await createOrg(
      `skill-env-flags-${randomUUID().slice(0, 8)}`,
      test.info().outputPath("skill-env-flags-org.json"),
    );
    const orgApi: APIRequestContext = await createApiContext({
      cookies: [],
      origins: [],
    });
    const runnerApi = await apiRequest.newContext({ baseURL: flagsApiUrl });
    let runner: FakeRunner | undefined;
    const flag = SettableFeatureFlag.remoteEnvironmentsEnabled;
    await login(orgApi, org.admin.email, org.admin.password);
    const context = await browser.newContext({
      storageState: await orgApi.storageState(),
    });
    try {
      await setOrgFeatureFlag(superAdminApi, org.orgId, flag, true);
      const key = randomUUID().slice(0, 8);
      const { environment, setupToken } = await createEnvironment(
        orgApi,
        `Ratsprotokolle ${key}`,
      );
      await assignEnvironment(orgApi, environment.id, {
        organization: true,
        teamIds: [],
      });
      runner = await connectFakeRunner(runnerApi, setupToken, manifest);
      const skill = await createPersonalSkill(orgApi, `Beschlusssuche ${key}`);
      const slug = skillSlug("user", skill.name);
      const saved = await requestSkillEnvironmentChange(
        orgApi,
        skill,
        environment.id,
        flagsApiUrl,
      );
      expect(saved.status()).toBe(200);
      expect(await useSkillInNewChat(orgApi, slug, flagsApiUrl)).toMatchObject(
        { requested: true },
      );

      await setOrgFeatureFlag(superAdminApi, org.orgId, flag, false);

      expect(await useSkillInNewChat(orgApi, slug, flagsApiUrl)).toEqual({
        requested: false,
        reply: `skill-environment::activated=${skill.instructions}`,
      });
      const page = await context.newPage();
      await page.goto(`${flagsBaseUrl}/skills/${skill.id}`);
      await expect(page.getByTestId("skill-properties-card")).toBeVisible();
      await expect(page.getByTestId("skill-required-environment")).toHaveCount(
        0,
      );
      const resaved = page.waitForResponse(
        (response) =>
          response.url().endsWith(`/skills/${skill.id}`) &&
          response.request().method() === "PUT",
      );
      await page.getByTestId("skill-properties-save").click();
      expect((await resaved).ok()).toBe(true);
      expect((await getSkill(orgApi, skill.id)).requiredEnvironmentId).toBe(
        environment.id,
      );
    } finally {
      runner?.stop();
      await setOrgFeatureFlag(superAdminApi, org.orgId, flag, null);
      await context.close();
      await runnerApi.dispose();
      await orgApi.dispose();
      await superAdminApi.dispose();
    }
  });
});
