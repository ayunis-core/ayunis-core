import type { APIRequestContext, Page } from "@playwright/test";
import { handOffSession } from "../../src/clients/api/session-tokens.client";
import { stubOfficeHost } from "../../src/clients/office-host-stub";
import {
  setWordWriteTarget,
  stubWordDocument,
  wordWriteState,
} from "../../src/clients/word-document-stub";
import { expect, test } from "../../src/fixtures/test";
import { sendMessage } from "../../src/flows/chat.flow";

const selection = "Selected text";

async function openWordProposal(page: Page, api: APIRequestContext) {
  await page.setViewportSize({ width: 360, height: 720 });
  await stubOfficeHost(page, { host: "Word" });
  await stubWordDocument(page, {
    body: "",
    selection: { text: selection, ooxml: "" },
  });
  const { refreshToken } = await handOffSession(api, "word");
  await page.addInitScript(
    (token) => localStorage.setItem("ayunis.word.refreshToken", token),
    refreshToken,
  );
  await page.goto("/word/taskpane.html");
  await expect(page.getByTestId("word-pane-signed-in")).toBeVisible();
  await sendMessage(page, "Draft a proposal for the planning report.");
  await expect(page.getByTestId("assistant-message").last()).toContainText(
    "The planning report draft is ready.",
  );
  return page.getByTestId("word-proposal").first();
}

test("Word writes once at the collapsed end only after explicit Apply", async ({
  api,
  page,
}) => {
  const proposal = await openWordProposal(page, api);
  const insert = proposal.getByRole("button", { name: "Insert into Word" });
  const confirm = proposal.getByRole("button", { name: "Apply", exact: true });
  await expect(confirm).toHaveCount(0);
  expect((await wordWriteState(page)).writes).toHaveLength(0);

  await insert.click();
  await expect(confirm).toBeVisible();
  expect((await wordWriteState(page)).writes).toHaveLength(0);
  await proposal.getByRole("button", { name: "Cancel", exact: true }).click();
  await expect.poll(async () => (await wordWriteState(page)).released).toBe(1);

  await insert.click();
  await confirm.click();
  await expect(proposal.getByRole("status")).toContainText("Inserted.");
  const end = 5 + selection.length;
  const { writes } = await wordWriteState(page);
  expect(writes).toEqual([
    {
      start: end,
      end,
      location: "Replace",
      html: expect.stringMatching(
        /^<p><br><\/p><h1>Planning report<\/h1>[\s\S]*<table>[\s\S]*<\/table><p><br><\/p>$/,
      ),
    },
  ]);
  await expect.poll(async () => (await wordWriteState(page)).released).toBe(2);
});

test("Word refuses a moved or protected anchor and a newer proposal version", async ({
  api,
  page,
}) => {
  const first = await openWordProposal(page, api);
  const insert = first.getByRole("button", { name: "Insert into Word" });
  const confirm = first.getByRole("button", { name: "Apply", exact: true });
  const status = first.getByRole("status");

  await insert.click();
  await expect(confirm).toBeVisible();
  await setWordWriteTarget(page, { start: 40, end: 40 });
  await confirm.click();
  await expect(status).toContainText("The insertion point has changed.");

  await insert.click();
  await expect(confirm).toBeVisible();
  await setWordWriteTarget(page, { locked: true });
  await confirm.click();
  await expect(status).toContainText("Word protects this insertion point.");
  await setWordWriteTarget(page, { locked: false });

  await sendMessage(page, "Revise the planning report proposal.");
  await expect(page.getByTestId("word-proposal")).toHaveCount(2);
  await insert.click();
  await confirm.click();
  await expect(status).toContainText("This proposal has changed.");
  expect((await wordWriteState(page)).writes).toHaveLength(0);
  await expect.poll(async () => (await wordWriteState(page)).released).toBe(3);
});
