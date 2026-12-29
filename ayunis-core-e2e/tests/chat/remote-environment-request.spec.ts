import { randomUUID } from "node:crypto";
import { request as apiRequest } from "@playwright/test";
import type { APIRequestContext, Page } from "@playwright/test";
import { login } from "../../src/clients/api/auth.client";
import {
  askForEnvironment,
  assignEnvironment,
  createEnvironment,
  disconnectEnvironment,
  requestAccessibleEnvironments,
  REQUEST_ENVIRONMENT_PROMPT,
} from "../../src/clients/api/environments.client";
import {
  createSuperAdminApiFor,
  setOrgFeatureFlag,
} from "../../src/clients/api/feature-flags.client";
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
import { sendMessage, startThread } from "../../src/flows/chat.flow";

// The mock model requests the environment its message names when the run
// offers it ("E2E request environment: "), answering
// `environment-request::<result>` once the user decided, and otherwise
// `environment-unavailable::requestable=<names>` with the environments the
// run offers (ayunis-core-backend/.../mock-request-environment-response.ts).

const manifest: RunnerManifest = {
  capabilities: { files: "read-write", shell: false },
  tools: [{ name: "read" }, { name: "write" }, { name: "edit" }],
  instructions: "# Ratsprotokolle\n\nProtokolle des Gemeinderats seit 2010.",
  skills: [],
  invalidItems: [],
};

const lastReply = (page: Page) =>
  page.getByTestId("assistant-message").last();

async function chatAsking(page: Page, name: string): Promise<string> {
  return startThread(page, `${REQUEST_ENVIRONMENT_PROMPT}${name} Beschlüsse 2024`);
}

test("a team member allows an environment the AI requests, only after the team was assigned, while a colleague outside the team can neither see nor request it", async ({
  api,
  browser,
  mail,
  publicApi,
}) => {
  test.setTimeout(180_000);
  const key = randomUUID().slice(0, 8);
  const name = `Ratsprotokolle ${key}`;
  const team = await createTeam(api, `Hauptamt ${key}`);
  const member = await createMemberSession(api, mail, `env-member-${key}`);
  const outsider = await createMemberSession(api, mail, `env-outsider-${key}`);
  await addTeamMember(api, team.id, member.member.id);
  const { environment, setupToken } = await createEnvironment(api, name);
  const runner = await connectFakeRunner(publicApi, setupToken, manifest);
  const memberContext = await browser.newContext({
    storageState: await member.api.storageState(),
  });
  const outsiderContext = await browser.newContext({
    storageState: await outsider.api.storageState(),
  });
  try {
    const memberPage = await memberContext.newPage();

    const beforeAssignment = await chatAsking(memberPage, name);
    await expect(lastReply(memberPage)).toContainText(
      "environment-unavailable::requestable=",
    );
    await expect(lastReply(memberPage)).not.toContainText(name);
    await expect(memberPage.getByTestId("environment-request")).toHaveCount(0);
    expect(await findThreadEnvironmentId(beforeAssignment)).toBeNull();

    await assignEnvironment(api, environment.id, {
      organization: false,
      teamIds: [team.id],
    });

    const allowed = await chatAsking(memberPage, name);
    const card = memberPage.getByTestId("environment-request").last();
    await expect(card).toHaveAttribute("data-state", "pending");
    await expect(card.getByTestId("environment-request-name")).toHaveText(name);
    await expect(
      card.locator('[data-offer="readFiles"], [data-offer="changeFiles"]'),
    ).toHaveCount(2);
    await expect(card.locator('[data-offer="runCommands"]')).toHaveCount(0);
    await expect(card.getByTestId("tool-confirmation-always-allow")).toHaveCount(
      0,
    );
    expect(await findThreadEnvironmentId(allowed)).toBeNull();

    await card.getByTestId("tool-confirmation-confirm").click();
    await expect(lastReply(memberPage)).toContainText(
      `environment-request::The remote environment "${name}" is now attached to this chat.`,
    );
    await expect(card).toHaveAttribute("data-state", "confirmed");
    expect(await findThreadEnvironmentId(allowed)).toBe(environment.id);

    const declined = await chatAsking(memberPage, name);
    await memberPage
      .getByTestId("environment-request")
      .last()
      .getByTestId("tool-confirmation-reject")
      .click();
    await expect(lastReply(memberPage)).toContainText(
      "environment-request::The user rejected this tool call.",
    );
    expect(await findThreadEnvironmentId(declined)).toBeNull();

    const outsiderPage = await outsiderContext.newPage();
    const outsiderChat = await chatAsking(outsiderPage, name);
    await expect(lastReply(outsiderPage)).toContainText(
      "environment-unavailable::requestable=",
    );
    await expect(lastReply(outsiderPage)).not.toContainText(name);
    await sendMessage(
      outsiderPage,
      `E2E call tool: ${JSON.stringify({
        name: "request_environment",
        arguments: { name },
      })}`,
    );
    await expect(lastReply(outsiderPage)).toContainText("tool-result::");
    await expect(
      outsiderPage.getByTestId("environment-request"),
    ).toHaveCount(0);
    expect(await findThreadEnvironmentId(outsiderChat)).toBeNull();
  } finally {
    runner.stop();
    await memberContext.close();
    await outsiderContext.close();
    await member.api.dispose();
    await outsider.api.dispose();
  }
});

test("an environment is not offered once its runner is disconnected", async ({
  api,
  publicApi,
}) => {
  const name = `Bauakten ${randomUUID().slice(0, 8)}`;
  const { environment, setupToken } = await createEnvironment(api, name);
  await assignEnvironment(api, environment.id, {
    organization: true,
    teamIds: [],
  });
  const runner = await connectFakeRunner(publicApi, setupToken, manifest);
  try {
    expect(await askForEnvironment(api, name)).toMatchObject({
      requested: true,
    });

    await disconnectEnvironment(api, environment.id);

    const offline = await askForEnvironment(api, name);
    expect(offline.requested).toBe(false);
    expect(offline.reply).toContain("environment-unavailable::requestable=");
    expect(offline.reply).not.toContain(name);
  } finally {
    runner.stop();
  }
});

// Same database, served by the backend that leaves
// FEATURE_REMOTE_ENVIRONMENTS_ENABLED unset, so the org settings decide (see
// .github/workflows/e2e-tests.yml). Runners connect to the backend whose chats
// use them, since online status lives in the API process.
const flagsApiUrl =
  process.env.E2E_RECORDINGS_DISABLED_API_URL ??
  process.env.E2E_RECORDINGS_DISABLED_BASE_URL ??
  "http://localhost:3003";

test.describe("with remote environments switched off for the org", () => {
  test.use({ storageState: { cookies: [], origins: [] } });

  test("chats neither offer nor list an environment that was offered before", async () => {
    test.setTimeout(120_000);
    const superAdminApi = await createSuperAdminApiFor(flagsApiUrl);
    const org = await createOrg(
      `env-chat-flags-${randomUUID().slice(0, 8)}`,
      test.info().outputPath("env-chat-flags-org.json"),
    );
    const orgApi: APIRequestContext = await createApiContext({
      cookies: [],
      origins: [],
    });
    const runnerApi = await apiRequest.newContext({ baseURL: flagsApiUrl });
    let runner: FakeRunner | undefined;
    const flag = SettableFeatureFlag.remoteEnvironmentsEnabled;
    try {
      await login(orgApi, org.admin.email, org.admin.password);
      await setOrgFeatureFlag(superAdminApi, org.orgId, flag, true);
      const name = `Ratsprotokolle ${randomUUID().slice(0, 8)}`;
      const { environment, setupToken } = await createEnvironment(orgApi, name);
      await assignEnvironment(orgApi, environment.id, {
        organization: true,
        teamIds: [],
      });
      runner = await connectFakeRunner(runnerApi, setupToken, manifest);
      expect(await askForEnvironment(orgApi, name, flagsApiUrl)).toMatchObject(
        { requested: true },
      );

      await setOrgFeatureFlag(superAdminApi, org.orgId, flag, false);

      expect(await askForEnvironment(orgApi, name, flagsApiUrl)).toEqual({
        requested: false,
        reply: "environment-unavailable::requestable=none",
      });
      expect(
        (await requestAccessibleEnvironments(orgApi, flagsApiUrl)).status(),
      ).toBe(404);
    } finally {
      runner?.stop();
      await setOrgFeatureFlag(superAdminApi, org.orgId, flag, null);
      await runnerApi.dispose();
      await orgApi.dispose();
      await superAdminApi.dispose();
    }
  });
});
