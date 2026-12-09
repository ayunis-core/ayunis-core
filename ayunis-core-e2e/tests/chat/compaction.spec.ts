import { login } from '../../src/clients/api/auth.client';
import {
  archiveLanguageCatalogModel,
  createLanguageCatalogModel,
  permitLanguageModel,
  removePermittedModel,
} from '../../src/clients/api/models.client';
import {
  createEmptyThread,
  deleteThread,
  sendThreadMessage,
} from '../../src/clients/api/threads.client';
import { test, expect } from '../../src/fixtures/test';
import { sendMessage } from '../../src/flows/chat.flow';

// The mock model holds the summary back while the compacted history carries
// this trigger, so the status row stays up long enough to reload.
const SLOW_COMPACTION_PROMPT = 'E2E slow compaction';

// The window leaves a message budget of about 40,000 tokens. The first two
// messages fill about 70 % of it, the third passes the 80 % that triggers a
// compaction while the history still fits the budget, so nothing is trimmed.
const CONTEXT_WINDOW_TOKENS = 48_000;
const LARGE_MESSAGE_TOKENS = 14_000;
const TRIGGERING_MESSAGE_TOKENS = 8_000;

/** Each " a" is one token for the shared estimate. */
function filler(tokens: number): string {
  return ' a'.repeat(tokens);
}

test('a long chat compacts behind a status row and keeps its whole history', async ({
  page,
  api,
  publicApi,
}) => {
  test.slow();
  const uniqueKey = Date.now().toString();
  await login(publicApi, 'admin@demo.local', 'admin');
  const catalogModel = await createLanguageCatalogModel(publicApi, {
    name: `e2e-compaction-${uniqueKey}`,
    displayName: `E2E Compaction ${uniqueKey}`,
    contextWindowSize: CONTEXT_WINDOW_TOKENS,
  });
  const permittedModel = await permitLanguageModel(api, catalogModel.id);
  const thread = await createEmptyThread(api, permittedModel.id);
  try {
    for (const text of [
      `${SLOW_COMPACTION_PROMPT} 1${filler(LARGE_MESSAGE_TOKENS)}`,
      `2${filler(LARGE_MESSAGE_TOKENS)}`,
    ]) {
      expect((await sendThreadMessage(api, thread.id, text)).ok()).toBe(true);
    }

    await page.goto(`/chats/${thread.id}`);
    await expect(page.getByTestId('assistant-message')).toHaveCount(2);
    await sendMessage(page, `3${filler(TRIGGERING_MESSAGE_TOKENS)}`);
    const status = page.getByTestId('chat-compaction-status');
    await expect(status).toBeVisible();
    // Re-attaching to the run while it compacts shows the status again.
    await page.reload();
    await expect(status).toBeVisible();
    await expect(status).toBeHidden({ timeout: 30_000 });
    await expect(page.getByTestId('assistant-message')).toHaveCount(3);

    // The compaction leaves no trace: the whole conversation, no status.
    await page.reload();
    await expect(page.getByTestId('user-message')).toHaveCount(3);
    await expect(page.getByTestId('assistant-message')).toHaveCount(3);
    await expect(status).toHaveCount(0);
  } finally {
    await deleteThread(api, thread.id);
    await removePermittedModel(api, permittedModel.id);
    await archiveLanguageCatalogModel(publicApi, catalogModel);
  }
});
