import type { Page } from "@playwright/test";
import {
  handOffSession,
  listThreadIdsForAccessToken,
  routeDenialWithBearer,
  withPaneApi,
} from "../../src/clients/api/session-tokens.client";
import { getThread } from "../../src/clients/api/threads.client";
import type { GetThreadResponseDto } from "../../src/clients/generated/ayunisCoreAPI.schemas";
import { stubOfficeHost } from "../../src/clients/office-host-stub";
import { createMemberSession } from "../../src/factories/user.factory";
import { expect, test } from "../../src/fixtures/test";
import { sendMessage, startThread } from "../../src/flows/chat.flow";

const DRAFT_PROMPT = "Draft a proposal for the planning report.";
const REVISE_PROMPT = "Revise the planning report proposal.";

function documentResults(thread: GetThreadResponseDto): string[] {
  return thread.messages.flatMap((message) =>
    message.role === "tool"
      ? message.content.flatMap((content) =>
          content.type === "tool_result" &&
          ["create_document", "update_document"].includes(content.toolName)
            ? [content.result]
            : [],
        )
      : [],
  );
}

async function reopenWordThread(page: Page, threadId: string): Promise<void> {
  await page.reload();
  await page.getByRole("button", { name: "History", exact: true }).click();
  await page.locator(`a[href="#chat-${threadId}"]`).click();
}

test("Word previews the exact stored draft and revision and handles a missing artifact", async ({
  api,
  page,
  mail,
}) => {
  await page.setViewportSize({ width: 360, height: 720 });
  await stubOfficeHost(page, { host: "Word" });
  const { accessToken, refreshToken } = await handOffSession(api, "word");
  await page.addInitScript((token) => {
    const key = "ayunis.word.refreshToken";
    if (!localStorage.getItem(key)) localStorage.setItem(key, token);
  }, refreshToken);
  await page.goto("/word/taskpane.html");
  await expect(page.getByTestId("word-pane-signed-in")).toBeVisible();

  await sendMessage(page, DRAFT_PROMPT);
  const cards = page.getByTestId("word-proposal");
  await expect(
    cards
      .first()
      .getByRole("heading", { name: "Planning report", exact: true }),
  ).toBeVisible();
  await expect(
    cards.first().getByRole("cell", { name: "Finance" }),
  ).toBeVisible();
  await expect(
    cards.first().getByRole("list").last().getByRole("listitem"),
  ).toHaveText("Review supporting figures");
  await expect(cards.first().getByRole("link")).toHaveCount(0);
  await expect(
    cards.first().getByRole("button", { name: "Apply", exact: true }),
  ).toHaveCount(0);
  await expect(page.getByTestId("assistant-message").last()).toContainText(
    "The planning report draft is ready.",
  );

  await sendMessage(page, REVISE_PROMPT);
  await expect(
    cards.nth(1).getByRole("heading", { name: "Revised planning report" }),
  ).toBeVisible();
  await expect(
    cards
      .first()
      .getByRole("heading", { name: "Planning report", exact: true }),
  ).toBeVisible();

  const [threadId] = await listThreadIdsForAccessToken(accessToken);
  const thread = await withPaneApi(accessToken, (paneApi) =>
    getThread(paneApi, threadId),
  );
  const results = documentResults(thread).map(
    (result) => JSON.parse(result) as unknown,
  );
  const { artifactId } = results[0] as { artifactId: string };
  expect(artifactId).toMatch(/^[a-f0-9-]{36}$/);
  expect(results).toEqual([
    { artifactId, version: 1 },
    { artifactId, version: 2 },
  ]);

  const member = await createMemberSession(
    api,
    mail,
    `word-proposal-${Date.now()}`,
  );
  try {
    const memberToken = await handOffSession(member.api, "word");
    expect(
      await routeDenialWithBearer(memberToken.accessToken, {
        method: "GET",
        path: `/artifacts/${artifactId}`,
      }),
    ).toMatchObject({ status: 404 });
  } finally {
    await member.api.dispose();
  }

  const exactGet = page.waitForResponse(`**/api/artifacts/${artifactId}`);
  await reopenWordThread(page, threadId);
  expect((await exactGet).status()).toBe(200);
  await expect(
    cards
      .first()
      .getByRole("heading", { name: "Planning report", exact: true }),
  ).toBeVisible();
  await expect(
    cards.nth(1).getByRole("heading", { name: "Revised planning report" }),
  ).toBeVisible();

  await page.route(`**/api/artifacts/${artifactId}`, (route) =>
    route.fulfill({ status: 404, json: { message: "Artifact not found" } }),
  );
  await reopenWordThread(page, threadId);
  await expect(
    page
      .getByRole("status")
      .filter({ hasText: "This document proposal is unavailable." }),
  ).toHaveCount(2);
  await expect(cards).toHaveCount(0);
});

test("Web document creation still opens the document in the artifact editor", async ({
  api,
  page,
}) => {
  const threadId = await startThread(page, DRAFT_PROMPT);
  await expect(page.getByTestId("assistant-message").last()).toContainText(
    "The planning report draft is ready.",
  );
  expect(documentResults(await getThread(api, threadId))).toEqual([
    "Tool has been displayed successfully",
  ]);
  await page
    .getByRole("button", { name: /Open in Editor|Im Editor öffnen/i })
    .click();
  await expect(page.getByTestId("artifact-document-content")).toContainText(
    "Planning report",
  );
});
