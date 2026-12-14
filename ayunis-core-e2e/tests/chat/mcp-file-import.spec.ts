import type { APIRequestContext, Page } from '@playwright/test';
import {
  HELD_TRANSCRIPTION_MARKER,
  transcriptionMock,
} from '../../src/clients/mistral-transcription-mock.client';
import { permitEmbeddingModel } from '../../src/clients/api/models.client';
import { listActiveRuns } from '../../src/clients/api/runs.client';
import {
  createEchoMcpIntegration,
  createThreadWithMcpIntegration,
} from '../../src/factories/mcp-integration.factory';
import { expect, test } from '../../src/fixtures/test';
import { sendMessage } from '../../src/flows/chat.flow';
import {
  confirmToolCall,
  toolConfirmationCard,
} from '../../src/flows/tool-confirmation.flow';
import {
  MCP_READ_FILE_PROMPT,
  type EchoMcpServer,
} from '../../src/servers/echo-mcp.server';

// Said by the transcription contract server's meeting, which the mock model
// can only quote after reading the imported recording with source_get_text.
const TRANSCRIPT_LINE = 'Der Haushalt ist beschlossen.';

// The MCP tool returns a recording whose transcription the contract server
// holds until the test releases it, so the run is reliably still waiting.
async function startWaitingRun(
  page: Page,
  api: APIRequestContext,
  echoMcpServer: EchoMcpServer,
) {
  await permitEmbeddingModel(api);
  const integration = await createEchoMcpIntegration(api, echoMcpServer);
  const threadId = await createThreadWithMcpIntegration(api, integration.id);
  const fileName = `${HELD_TRANSCRIPTION_MARKER}-${Date.now()}.wav`;

  await page.goto(`/chats/${threadId}`);
  await sendMessage(page, `${MCP_READ_FILE_PROMPT}${fileName}`);
  await confirmToolCall(page);

  await expect(toolConfirmationCard(page)).toHaveAttribute(
    'data-state',
    'confirmed',
  );
  await expect(page.getByTestId('attachment-progress')).toHaveAttribute(
    'data-status',
    'in_progress',
  );
  await expect.poll(() => transcriptionMock.held(api)).toContain(fileName);
  return { threadId, fileName };
}

test('a chat waits for the file an MCP tool returned and answers from it in the same answer', async ({
  page,
  api,
  echoMcpServer,
}) => {
  test.setTimeout(120_000);
  const { fileName } = await startWaitingRun(page, api, echoMcpServer);

  await page.reload();
  await expect(page.getByTestId('attachment-progress')).toHaveAttribute(
    'data-status',
    'in_progress',
  );
  await transcriptionMock.release(api, fileName);

  const answer = page.getByTestId('assistant-message').last();
  await expect(answer).toContainText('mcp-file-content::');
  await expect(answer).toContainText(TRANSCRIPT_LINE);
  await expect(page.getByTestId('attachment-progress')).toHaveCount(0);
});

test('stopping a chat while it waits for an imported file ends the wait and the run', async ({
  page,
  api,
  echoMcpServer,
}) => {
  test.setTimeout(120_000);
  const { threadId, fileName } = await startWaitingRun(
    page,
    api,
    echoMcpServer,
  );

  try {
    await page.getByTestId('cancel').click();

    await expect(page.getByTestId('attachment-progress')).toHaveCount(0);
    await expect
      .poll(async () => (await listActiveRuns(api)).map((run) => run.threadId))
      .not.toContain(threadId);
  } finally {
    await transcriptionMock.release(api, fileName);
  }
});
