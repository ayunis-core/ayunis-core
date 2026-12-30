import { randomUUID } from "node:crypto";
import type { Page } from "@playwright/test";
import {
  assignEnvironment,
  environmentToolResults,
  getEnvironment,
  REQUEST_ENVIRONMENT_PROMPT,
  setEnvironmentConfirmations,
  useEnvironmentPrompt,
} from "../../src/clients/api/environments.client";
import { expect, test } from "../../src/fixtures/test";
import { sendMessage, startThread } from "../../src/flows/chat.flow";
import { connectEnvironment } from "../../src/flows/remote-environment.flow";

// A real environment runner container with the shell on (see
// remote-environment-tools.spec.ts for how the mock model calls its tools).

const lastReply = (page: Page) =>
  page.getByTestId("assistant-message").last();

const runCommand = (command: string) =>
  useEnvironmentPrompt("bash", { command });

async function confirmCommandsInSettings(
  page: Page,
  environmentId: string,
): Promise<void> {
  await page.goto(`/admin-settings/integrations/environments/${environmentId}`);
  await page.getByTestId("environment-confirm-commands").click();
  await page.getByTestId("environment-save").click();
}

test("with commands to confirm, every command waits for the user's decision and a declined one doesn't run; without, commands run at once", async ({
  api,
  page,
}) => {
  test.setTimeout(240_000);
  const key = randomUUID().slice(0, 8);
  const name = `Bauakten ${key}`;
  const marker = `/tmp/declined-${key}`;
  const { environment, runner } = await connectEnvironment(
    api,
    name,
    undefined,
    { shell: true },
  );
  try {
    await assignEnvironment(api, environment.id, {
      organization: true,
      teamIds: [],
    });
    await confirmCommandsInSettings(page, environment.id);
    await expect
      .poll(
        async () => (await getEnvironment(api, environment.id)).confirmations,
      )
      .toEqual({ fileChanges: false, commands: true, pluginTools: [] });

    const threadId = await startThread(page, `${REQUEST_ENVIRONMENT_PROMPT}${name}`);
    await page
      .getByTestId("environment-request")
      .last()
      .getByTestId("tool-confirmation-confirm")
      .click();
    await expect(lastReply(page)).toContainText("is now attached to this chat");

    await sendMessage(page, runCommand(`touch ${marker}`));
    const declined = page.getByTestId("tool-confirmation").last();
    await expect(declined).toHaveAttribute("data-state", "pending");
    await expect(declined.getByTestId("tool-confirmation-always-allow")).toHaveCount(0);
    expect(await environmentToolResults(api, threadId)).toHaveLength(0);
    await declined.getByTestId("tool-confirmation-reject").click();
    await expect(lastReply(page)).toContainText(
      "environment-tool-result::The user rejected this tool call.",
    );

    await sendMessage(page, runCommand(`ls ${marker}`));
    await page
      .getByTestId("tool-confirmation")
      .last()
      .getByTestId("tool-confirmation-confirm")
      .click();
    await expect(lastReply(page)).toContainText("No such file or directory");

    await setEnvironmentConfirmations(api, environment.id, {
      fileChanges: false,
      commands: false,
      pluginTools: [],
    });
    await sendMessage(page, runCommand(`echo Freibad-${key}`));
    await expect(lastReply(page)).toContainText(
      `environment-tool-result::Freibad-${key}`,
    );
    await expect(page.getByTestId("tool-confirmation")).toHaveCount(2);
  } finally {
    await runner.remove();
  }
});
