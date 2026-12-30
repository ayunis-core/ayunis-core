import { randomUUID } from "node:crypto";
import type { APIRequestContext, Page } from "@playwright/test";
import {
  getPiiWhitelist,
  setPiiWhitelist,
} from "../../src/clients/api/anonymization-settings.client";
import { login } from "../../src/clients/api/auth.client";
import {
  allowRequestedEnvironment,
  assignEnvironment,
  disconnectEnvironment,
  environmentToolResults,
  REQUEST_ENVIRONMENT_PROMPT,
  sendToChat,
  setEnvironmentInstructions,
  SHOW_ENVIRONMENT_INSTRUCTIONS_PROMPT,
  useEnvironmentPrompt,
} from "../../src/clients/api/environments.client";
import {
  createSuperAdminApiFor,
  setOrgFeatureFlag,
} from "../../src/clients/api/feature-flags.client";
import { generatedApi } from "../../src/clients/api/generated-api";
import { createChat, defaultModel } from "../../src/clients/api/memory.client";
import { addTeamMember, createTeam } from "../../src/clients/api/teams.client";
import type { RunnerContainer } from "../../src/clients/environment-runner-container.client";
import { attachEnvironmentToThread } from "../../src/clients/environments.database.client";
import { SettableFeatureFlag } from "../../src/clients/generated/ayunisCoreAPI.schemas";
import { createApiContext } from "../../src/factories/api-context.factory";
import { createOrg } from "../../src/factories/org.factory";
import { createMemberSession } from "../../src/factories/user.factory";
import { expect, test } from "../../src/fixtures/test";
import { sendMessage, startThread } from "../../src/flows/chat.flow";
import { connectEnvironment } from "../../src/flows/remote-environment.flow";

// Every test connects a real environment runner container (the image built
// from apps/environment-runner) with the fixture working directory
// ayunis-core-e2e/fixtures/remote-environment. The mock model calls the
// attached environment's tool a message names ("E2E use environment: …") and
// answers `environment-tool-result::<result>`, or
// `environment-tool-unavailable::notice=<unavailable|offline|none>` when the
// run doesn't offer the tool (ayunis-core-backend/.../mock-environment-tool-response.ts).

const READ_DECISIONS = useEnvironmentPrompt("read", {
  path: "beschluesse-2024.md",
});
const DECISION = "Der Gemeinderat beschließt die Sanierung des Freibads";

const lastReply = (page: Page) =>
  page.getByTestId("assistant-message").last();

const environmentToolStep = (page: Page) =>
  page
    .locator(
      '[data-testid="agent-run-tool-step"][data-tool-name="environment__read"]',
    )
    .last();

async function allowEnvironment(page: Page, name: string): Promise<void> {
  await sendMessage(page, `${REQUEST_ENVIRONMENT_PROMPT}${name}`);
  await page
    .getByTestId("environment-request")
    .last()
    .getByTestId("tool-confirmation-confirm")
    .click();
  await expect(lastReply(page)).toContainText(
    `environment-request::The remote environment "${name}" is now attached to this chat.`,
  );
}

test("a team member's chat works with the environment's files, instructions and skills only while the team is assigned", async ({
  api,
  browser,
  mail,
}) => {
  test.setTimeout(240_000);
  const key = randomUUID().slice(0, 8);
  const name = `Ratsprotokolle ${key}`;
  const team = await createTeam(api, `Hauptamt ${key}`);
  const member = await createMemberSession(api, mail, `env-tools-${key}`);
  await addTeamMember(api, team.id, member.member.id);
  const { environment, runner } = await connectEnvironment(api, name);
  await setEnvironmentInstructions(
    api,
    environment.id,
    "Antworte in höchstens drei Sätzen.",
  );
  const memberContext = await browser.newContext({
    storageState: await member.api.storageState(),
  });
  try {
    const page = await memberContext.newPage();

    const threadId = await startThread(page, READ_DECISIONS);
    await expect(lastReply(page)).toContainText(
      "environment-tool-unavailable::notice=none",
    );
    await expect(environmentToolStep(page)).toHaveCount(0);

    await assignEnvironment(api, environment.id, {
      organization: false,
      teamIds: [team.id],
    });
    await allowEnvironment(page, name);
    await sendMessage(page, READ_DECISIONS);
    await expect(lastReply(page)).toContainText(
      `environment-tool-result::`,
    );
    await expect(lastReply(page)).toContainText(DECISION);
    await page.getByTestId("agent-run-activity-toggle").last().click();
    await expect(environmentToolStep(page)).toHaveAttribute(
      "data-status",
      "done",
    );

    const section = await sendToChat(
      member.api,
      threadId,
      SHOW_ENVIRONMENT_INSTRUCTIONS_PROMPT,
    );
    expect(section).toContain(`<ayunis-environment-instructions>
<inside-ayunis>
Antworte in höchstens drei Sätzen.
</inside-ayunis>
<inside-environment>
# Ratsprotokolle`);
    expect(section).toContain(
      "Nenne bei jedem Beschluss das Datum der Sitzung.\n</inside-environment>\n</ayunis-environment-instructions>",
    );
    expect(section).toContain("<name>beschluss-suche</name>");
    expect(section).toContain(
      "<location>/workspace/.agents/skills/beschluss-suche/SKILL.md</location>",
    );

    await assignEnvironment(api, environment.id, {
      organization: false,
      teamIds: [],
    });
    await page.reload();
    await sendMessage(page, READ_DECISIONS);
    await expect(lastReply(page)).toContainText(
      "environment-tool-unavailable::notice=unavailable",
    );
    expect(await environmentToolResults(member.api, threadId)).toHaveLength(1);
  } finally {
    await runner.remove();
    await memberContext.close();
    await member.api.dispose();
  }
});

test("a call of an environment that went offline fails with a clear error in the chat instead of waiting", async ({
  api,
  page,
}) => {
  test.setTimeout(180_000);
  const name = `Bauakten ${randomUUID().slice(0, 8)}`;
  const { environment, runner } = await connectEnvironment(api, name);
  try {
    await assignEnvironment(api, environment.id, {
      organization: true,
      teamIds: [],
    });
    await startThread(page, "Ich brauche die Bauakten.");
    await allowEnvironment(page, name);

    await sendMessage(
      page,
      useEnvironmentPrompt("read", { path: "beschluesse-2024.md" }, 8_000),
    );
    await expect(lastReply(page)).toContainText("environment-tool-pending");
    await disconnectEnvironment(api, environment.id);

    await expect(lastReply(page)).toContainText(
      `The remote environment "${name}" is offline, so the call could not run.`,
    );
    await page.getByTestId("agent-run-activity-toggle").last().click();
    await environmentToolStep(page).click();
    await expect(page.getByTestId("agent-run-tool-result").last()).toContainText(
      `The remote environment "${name}" is offline`,
    );
  } finally {
    await runner.remove();
  }
});

test.describe("in an anonymous chat", () => {
  // eslint-disable-next-line playwright/no-skipped-test -- environment gate, not a disabled test: the CI stack runs without the anonymisation service
  test.skip(
    process.env.E2E_WITH_ANONYMISATION !== "true",
    "requires the anonymisation service (E2E_WITH_ANONYMISATION=true against a --with-anonymisation stack)",
  );

  test("masks personal data in the environment's results before the model sees them", async ({
    api,
    page,
  }) => {
    test.setTimeout(180_000);
    const name = `Ratsprotokolle ${randomUUID().slice(0, 8)}`;
    const email = "petra.schneider@musterstadt.de";
    const { environment, runner } = await connectEnvironment(api, name);
    // The worker org is shared with other specs, so its whitelist is
    // restored. The detector takes the file name in the message for an
    // address and would mask it in the call's arguments.
    const whitelist = await getPiiWhitelist(api);
    try {
      await setPiiWhitelist(api, [
        ...whitelist,
        { category: "url_or_ip", pattern: "ansprechpartner" },
      ]);
      await assignEnvironment(api, environment.id, {
        organization: true,
        teamIds: [],
      });
      // The request flow is covered above; in an anonymous chat the
      // anonymisation service would mask the environment's name in the
      // message that asks the mock model for it.
      const { id: threadId } = await generatedApi.threadsControllerCreate(
        { modelId: (await defaultModel(api)).id, isAnonymous: true },
        { api },
      );
      await attachEnvironmentToThread(threadId, environment.id);
      await page.goto(`/chats/${threadId}`);
      await sendMessage(
        page,
        useEnvironmentPrompt("read", { path: "ansprechpartner" }),
      );
      await expect(lastReply(page)).toContainText("environment-tool-result::");

      const [result] = await environmentToolResults(api, threadId);
      expect(result.result).toContain("Für Rückfragen zum Freibad");
      expect(result.result).not.toContain(email);
      expect(result.result).toMatch(/\{\{pii:[A-Za-z_]+_\d+\}\}/);
      await expect(
        page.getByTestId("pii-mask").filter({ hasText: email }).first(),
      ).toBeVisible();
    } finally {
      await setPiiWhitelist(api, whitelist);
      await runner.remove();
    }
  });
});

// Same database, served by the backend that leaves
// FEATURE_REMOTE_ENVIRONMENTS_ENABLED unset, so the org settings decide (see
// .github/workflows/e2e-tests.yml). The runner connects to the backend whose
// chats use it, since online status lives in the API process.
const flagsApiUrl =
  process.env.E2E_RECORDINGS_DISABLED_API_URL ??
  process.env.E2E_RECORDINGS_DISABLED_BASE_URL ??
  "http://localhost:3003";

test.describe("with remote environments switched off for the org", () => {
  test.use({ storageState: { cookies: [], origins: [] } });

  test("a chat that used an environment goes on without it", async () => {
    test.setTimeout(180_000);
    const superAdminApi = await createSuperAdminApiFor(flagsApiUrl);
    const org = await createOrg(
      `env-tools-flags-${randomUUID().slice(0, 8)}`,
      test.info().outputPath("env-tools-flags-org.json"),
    );
    const orgApi: APIRequestContext = await createApiContext({
      cookies: [],
      origins: [],
    });
    let runner: RunnerContainer | undefined;
    const flag = SettableFeatureFlag.remoteEnvironmentsEnabled;
    try {
      await login(orgApi, org.admin.email, org.admin.password);
      await setOrgFeatureFlag(superAdminApi, org.orgId, flag, true);
      const name = `Ratsprotokolle ${randomUUID().slice(0, 8)}`;
      const connected = await connectEnvironment(orgApi, name, flagsApiUrl);
      runner = connected.runner;
      await assignEnvironment(orgApi, connected.environment.id, {
        organization: true,
        teamIds: [],
      });
      const threadId = await createChat(orgApi);
      await sendToChat(
        orgApi,
        threadId,
        `${REQUEST_ENVIRONMENT_PROMPT}${name}`,
        flagsApiUrl,
      );
      expect(
        await allowRequestedEnvironment(orgApi, threadId, flagsApiUrl),
      ).toContain("is now attached to this chat");
      expect(
        await sendToChat(orgApi, threadId, READ_DECISIONS, flagsApiUrl),
      ).toContain(DECISION);

      await setOrgFeatureFlag(superAdminApi, org.orgId, flag, false);

      expect(
        await sendToChat(orgApi, threadId, READ_DECISIONS, flagsApiUrl),
      ).toBe("environment-tool-unavailable::notice=none");
      expect(await sendToChat(orgApi, threadId, "Danke!", flagsApiUrl)).toBe(
        `${org.defaultModel.provider}::${org.defaultModel.name}`,
      );
    } finally {
      await runner?.remove();
      await setOrgFeatureFlag(superAdminApi, org.orgId, flag, null);
      await orgApi.dispose();
      await superAdminApi.dispose();
    }
  });
});
