import { randomUUID } from "node:crypto";
import { createEnvironment } from "../../src/clients/api/environments.client";
import {
  openRunnerSession,
  pollRunnerSession,
  registerRunner,
  type RunnerManifest,
} from "../../src/clients/environment-runner.client";
import { expect, test } from "../../src/fixtures/test";

const manifest: RunnerManifest = {
  capabilities: { files: "read-only", shell: false },
  tools: [
    {
      name: "ris_search",
      title: "Ratsinformationssystem durchsuchen",
      description: "Sucht Beschlüsse im Ratsinformationssystem.",
    },
  ],
  instructions: "# Ratsprotokolle\n\nProtokolle des Gemeinderats seit 2010.",
  skills: [
    {
      name: "protokoll-suche",
      description: "Findet Beschlüsse nach Thema und Jahr.",
      path: "/workspace/.agents/skills/protokoll-suche/SKILL.md",
    },
  ],
  invalidItems: [
    {
      kind: "plugin",
      name: "ris",
      path: "/plugins/ris",
      reason: "plugin.json is missing",
    },
  ],
  warnings: [
    {
      name: "ratsinfo",
      path: "/plugins/ratsinfo/hooks.json",
      message:
        "Hooks are not supported by the environment runner; hooks.json is ignored.",
    },
  ],
};

test("an environment that connects with its setup token shows as online with what it offers, and disconnecting it locks the runner out", async ({
  api,
  page,
  publicApi,
}) => {
  const { environment, setupToken } = await createEnvironment(
    api,
    `Ratsprotokolle ${randomUUID().slice(0, 8)}`,
  );
  const credential = await registerRunner(publicApi, setupToken);
  const opened = await openRunnerSession(publicApi, credential, manifest);
  expect(opened.status()).toBe(200);
  const { sessionId } = (await opened.json()) as { sessionId: string };
  expect(
    (await pollRunnerSession(publicApi, credential, sessionId)).status(),
  ).toBe(200);

  await page.goto(
    `/admin-settings/integrations/environments/${environment.id}`,
  );
  await expect(
    page.getByTestId("environment-connection-status"),
  ).toHaveAttribute("data-status", "online");
  await expect(page.getByTestId("environment-tools")).toContainText(
    "ris_search",
  );
  await expect(page.getByTestId("environment-skills")).toContainText(
    "protokoll-suche",
  );
  await page.getByTestId("environment-agents-md-toggle").click();
  await expect(page.getByTestId("environment-agents-md")).toContainText(
    "Protokolle des Gemeinderats seit 2010.",
  );
  await expect(page.getByTestId("environment-invalid-items")).toContainText(
    "plugin.json is missing",
  );
  await expect(page.getByTestId("environment-warnings")).toContainText(
    "ratsinfo: Hooks are not supported",
  );
  await expect(page.getByTestId("environment-description")).toHaveAttribute(
    "placeholder",
    "Protokolle des Gemeinderats seit 2010.",
  );

  await page.getByTestId("environment-disconnect").click();
  await page.getByTestId("confirmation-confirm").click();

  await expect(
    page.getByTestId("environment-connection-status"),
  ).toHaveAttribute("data-status", "offline");
  await expect(page.getByTestId("environment-disconnect")).toHaveCount(0);
  await expect(page.getByTestId("environment-tools")).toContainText(
    "ris_search",
  );
  expect(
    (await pollRunnerSession(publicApi, credential, sessionId)).status(),
  ).toBe(401);
  expect(
    (await openRunnerSession(publicApi, credential, manifest)).status(),
  ).toBe(401);
});
