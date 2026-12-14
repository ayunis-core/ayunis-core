import type { ProviderChunk, ProviderRequest } from '@ayunis/inference';

const SLOW_RESPONSE_PROMPT = 'E2E slow response';
const SLOW_COMPACTION_PROMPT = 'E2E slow compaction';
// The start of the runs module's CONVERSATION_SUMMARY_PROMPT, which ends
// every compaction's summary request.
const CONVERSATION_SUMMARY_PROMPT_START = 'Summarize the conversation so far';
const SLOW_RESPONSE_MS = 10_000;

/**
 * Holds the response back while the last user message carries the trigger
 * (a recording summary's input names its recording), or while a chat whose
 * compacted history carries the compaction trigger is summarized, so a test
 * can act while a background model call is running.
 */
export function mockSlowResponse(
  request: ProviderRequest,
  userText: string,
  response: AsyncIterable<ProviderChunk>,
): AsyncIterable<ProviderChunk> {
  return userText.includes(SLOW_RESPONSE_PROMPT) ||
    isSlowCompaction(request, userText)
    ? slowResponse(response)
    : response;
}

function isSlowCompaction(request: ProviderRequest, userText: string): boolean {
  return (
    userText.startsWith(CONVERSATION_SUMMARY_PROMPT_START) &&
    request.messages.some((message) =>
      message.content.some(
        (content) =>
          content.type === 'text' &&
          content.text.includes(SLOW_COMPACTION_PROMPT),
      ),
    )
  );
}

async function* slowResponse(
  response: AsyncIterable<ProviderChunk>,
): AsyncIterable<ProviderChunk> {
  await new Promise((resolve) => setTimeout(resolve, SLOW_RESPONSE_MS));
  yield* response;
}
