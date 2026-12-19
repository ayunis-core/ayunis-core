import type { ProviderChunk, ProviderRequest } from '@ayunis/inference';
import { mockTextResponse, mockToolCallResponse } from './mock-chunk-responses';
import { mockLoadToolsFirst } from './mock-load-tools-response';

const CREATE_PROMPT = /^E2E create JSX (\{.*\})$/s;
const CALL_ID_PREFIX = 'mock-create-jsx-';

/**
 * "E2E create JSX <json>" calls `create_jsx` with those arguments, so a spec
 * can render its own artifact source, then answers `jsx-created`.
 */
export function mockCreateJsxResponse(
  request: ProviderRequest,
  userText: string,
): AsyncIterable<ProviderChunk> | null {
  const args = CREATE_PROMPT.exec(userText)?.[1];
  if (!args) return null;
  const loading = mockLoadToolsFirst(request, 'create_jsx');
  if (loading) return loading;
  if (calledSinceLastUserMessage(request)) {
    return mockTextResponse('jsx-created');
  }
  return mockToolCallResponse(
    CALL_ID_PREFIX,
    'create_jsx',
    JSON.parse(args) as Record<string, unknown>,
  );
}

function calledSinceLastUserMessage(request: ProviderRequest): boolean {
  const lastUser = request.messages.findLastIndex(
    (message) => message.role === 'user',
  );
  return request.messages
    .slice(lastUser + 1)
    .flatMap((message) => message.content)
    .some(
      (part) =>
        part.type === 'tool_result' &&
        part.toolCallId.startsWith(CALL_ID_PREFIX),
    );
}
