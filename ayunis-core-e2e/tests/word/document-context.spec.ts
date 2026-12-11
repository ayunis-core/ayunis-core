import type { APIRequestContext, Page } from "@playwright/test";
import {
  handOffSession,
  listThreadIdsForAccessToken,
  withPaneApi,
} from "../../src/clients/api/session-tokens.client";
import { getThread } from "../../src/clients/api/threads.client";
import { stubOfficeHost } from "../../src/clients/office-host-stub";
import {
  stubWordDocument,
  wordReadTargets,
} from "../../src/clients/word-document-stub";
import { expect, test } from "../../src/fixtures/test";
import { sendMessage } from "../../src/flows/chat.flow";

const BODY_PROMPT = "What is this document about?";
const SELECTION_PROMPT = "Summarize the selected Word text.";

function documentXml(content: string): string {
  return `<pkg:package xmlns:pkg="http://schemas.microsoft.com/office/2006/xmlPackage">
    <pkg:part pkg:name="/word/document.xml">
      <pkg:xmlData>
        <w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"><w:body>${content}</w:body></w:document>
      </pkg:xmlData>
    </pkg:part>
  </pkg:package>`;
}

function paragraph(text: string): string {
  return `<w:p><w:r><w:t>${text}</w:t></w:r></w:p>`;
}

const defaultDocument = {
  body: documentXml(
    '<w:p><w:pPr><w:pStyle w:val="Heading1"/></w:pPr><w:r><w:t>Budget overview</w:t></w:r></w:p>' +
      paragraph("Internal budget body") +
      `<w:tbl><w:tr><w:tc>${paragraph("Operations")}</w:tc><w:tc>${paragraph("1200")}</w:tc></w:tr></w:tbl>`,
  ),
  selection: {
    text: "Selected sentence",
    ooxml: documentXml(paragraph("Selected sentence")),
  },
};

async function openWord(
  page: Page,
  api: APIRequestContext,
  fixture = defaultDocument,
) {
  await stubOfficeHost(page, { host: "Word" });
  await stubWordDocument(page, fixture);
  const { accessToken, refreshToken } = await handOffSession(api, "word");
  await page.addInitScript(
    (token) => localStorage.setItem("ayunis.word.refreshToken", token),
    refreshToken,
  );
  await page.goto("/word/taskpane.html");
  await expect(page.getByTestId("word-pane-signed-in")).toBeVisible();
  return accessToken;
}

function latestAnswer(page: Page) {
  return page.getByTestId("assistant-message").last();
}

async function wordToolResults(accessToken: string): Promise<string[]> {
  const [threadId] = await listThreadIdsForAccessToken(accessToken);
  const thread = await withPaneApi(accessToken, (api) =>
    getThread(api, threadId),
  );
  return thread.messages.flatMap((message) =>
    message.role === "tool"
      ? message.content.flatMap((content) =>
          content.type === "tool_result" &&
          content.toolName === "word__read_document"
            ? [content.result]
            : [],
        )
      : [],
  );
}

test("reads the body or selection only when requested and resumes the run with the result", async ({
  api,
  page,
  org,
}) => {
  const accessToken = await openWord(page, api);
  expect(await wordReadTargets(page)).toEqual([]);
  await sendMessage(page, "Say hello.");
  await expect(latestAnswer(page)).toContainText(
    `${org.defaultModel.provider}::${org.defaultModel.name}`,
  );
  expect(await wordReadTargets(page)).toEqual([]);

  await sendMessage(page, BODY_PROMPT);
  await expect(latestAnswer(page)).toContainText("word-context::");
  await expect(latestAnswer(page)).toContainText("Budget overview");
  await expect(latestAnswer(page)).toContainText("Operations");
  await expect(latestAnswer(page)).not.toContainText("Selected sentence");

  await sendMessage(page, SELECTION_PROMPT);
  await expect(latestAnswer(page)).toContainText("Selected sentence");
  await expect(latestAnswer(page)).not.toContainText("Internal budget body");
  expect(await wordReadTargets(page)).toEqual(["body", "selection"]);
  const results = await wordToolResults(accessToken);
  expect(results).toHaveLength(2);
  expect(results[0]).toContain("Internal budget body");
  expect(results[1]).toContain("Selected sentence");
  expect(results[1]).toContain("sourceSnapshotId");
  expect(results.join("")).not.toContain("<w:document");
});

test("refuses oversized or empty Word targets without submitting partial document text", async ({
  api,
  page,
}) => {
  await openWord(page, api, {
    body: documentXml(paragraph("Private body marker " + "x".repeat(30_000))),
    selection: {
      text: "",
      ooxml: documentXml(paragraph("Private selection marker")),
    },
  });
  await sendMessage(page, BODY_PROMPT);
  await expect(latestAnswer(page)).toContainText(
    "smaller part of the document",
  );
  await expect(latestAnswer(page)).not.toContainText("Private body marker");

  await sendMessage(page, SELECTION_PROMPT);
  await expect(latestAnswer(page)).toContainText(
    "selection contains no readable text",
  );
  await expect(latestAnswer(page)).not.toContainText(
    "Private selection marker",
  );
});

test("resumes a pending Word result after the user returns from History", async ({
  api,
  page,
}) => {
  const accessToken = await openWord(page, api);
  await sendMessage(page, "Open a chat.");
  await expect(latestAnswer(page)).toBeVisible();
  const [threadId] = await listThreadIdsForAccessToken(accessToken);
  const threadLink = page.getByTestId("chat-card").first().getByRole("link");

  let release!: () => void;
  const gate = new Promise<void>((resolve) => {
    release = resolve;
  });
  await page.route(
    "**/api/runs/send-message",
    async (route) => {
      await gate;
      await route.continue();
    },
    { times: 1 },
  );
  const request = page.waitForRequest("**/api/runs/send-message");
  const result = page.waitForResponse("**/api/runs/send-message");
  try {
    await sendMessage(page, BODY_PROMPT);
    await request;
    await page.getByRole("button", { name: "History", exact: true }).click();
    await expect(threadLink).toHaveAttribute("href", `#chat-${threadId}`);
    release();
    await (await result).finished();
    expect(await wordReadTargets(page)).toEqual([]);

    await threadLink.click();
    await expect(latestAnswer(page)).toContainText("Budget overview");
    expect(await wordReadTargets(page)).toEqual(["body"]);
  } finally {
    release();
  }
});

test("the same document question from the web does not get the Word tool", async ({
  page,
  org,
}) => {
  await page.goto("/chat");
  await sendMessage(page, BODY_PROMPT);
  await expect(latestAnswer(page)).toContainText(
    `${org.defaultModel.provider}::${org.defaultModel.name}`,
  );
  await expect(latestAnswer(page)).not.toContainText("word-context::");
});
