import type { ProviderChunk, ProviderRequest } from '@ayunis/inference';
import { mockTextResponse, mockToolCallResponse } from './mock-chunk-responses';

const TOOL_NAME = 'word__read_document';
const CALL_ID_PREFIX = 'mock-word-read-';

const prompts = new Map([
  ['What is this document about?', 'body'],
  ['Summarize the selected Word text.', 'selection'],
]);

export function mockWordToolResponse(
  request: ProviderRequest,
  userText: string,
): AsyncIterable<ProviderChunk> | null {
  const target = prompts.get(userText);
  if (!target || !request.tools.some((tool) => tool.name === TOOL_NAME))
    return null;

  const lastUser = request.messages.findLastIndex(
    (message) => message.role === 'user',
  );
  const result = request.messages
    .slice(lastUser + 1)
    .flatMap((message) => message.content)
    .find(
      (part) =>
        part.type === 'tool_result' &&
        part.toolCallId.startsWith(CALL_ID_PREFIX),
    );
  return result?.type === 'tool_result'
    ? mockTextResponse(`word-context::${result.result}`)
    : mockToolCallResponse(CALL_ID_PREFIX, TOOL_NAME, { target });
}
