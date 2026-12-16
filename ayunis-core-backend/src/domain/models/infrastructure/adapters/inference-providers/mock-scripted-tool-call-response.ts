import type { ProviderChunk, ProviderRequest } from '@ayunis/inference';
import { mockLoadToolsFirst } from './mock-load-tools-response';
import { mockTextResponse, mockToolCallResponse } from './mock-chunk-responses';

const PROMPT_PREFIX = 'E2E call tool: ';
const CALL_ID_PREFIX = 'mock-scripted-tool-call-';

interface ScriptedToolCall {
  name: string;
  arguments: Record<string, unknown>;
}

/**
 * "E2E call tool: {"name": …, "arguments": {…}}" calls that tool once with
 * those arguments, loading the tool groups first when it is not offered yet,
 * and then answers with its result: `tool-result::<result>`, followed by
 * `[images:<n>]` when the result carried images. Lets E2E specs create state
 * only a model's tool call can create, and see what a client tool posted.
 */
export function mockScriptedToolCallResponse(
  request: ProviderRequest,
  userText: string,
): AsyncIterable<ProviderChunk> | null {
  const call = parseScriptedToolCall(userText);
  if (!call) return null;
  const loading = mockLoadToolsFirst(request, call.name);
  if (loading) return loading;
  const result = scriptedCallResult(request);
  return result === null
    ? mockToolCallResponse(CALL_ID_PREFIX, call.name, call.arguments)
    : mockTextResponse(`tool-result::${result}`);
}

function parseScriptedToolCall(userText: string): ScriptedToolCall | null {
  if (!userText.startsWith(PROMPT_PREFIX)) return null;
  try {
    const value: unknown = JSON.parse(userText.slice(PROMPT_PREFIX.length));
    if (typeof value !== 'object' || value === null) return null;
    const { name, arguments: args } = value as Record<string, unknown>;
    return typeof name === 'string' && typeof args === 'object' && args
      ? { name, arguments: args as Record<string, unknown> }
      : null;
  } catch {
    return null;
  }
}

function scriptedCallResult(request: ProviderRequest): string | null {
  const lastUser = request.messages.findLastIndex(
    (message) => message.role === 'user',
  );
  for (const message of request.messages.slice(lastUser + 1)) {
    if (message.role !== 'tool_result') continue;
    for (const part of message.content) {
      if (
        part.type === 'tool_result' &&
        part.toolCallId.startsWith(CALL_ID_PREFIX)
      ) {
        return part.images?.length
          ? `${part.result} [images:${part.images.length}]`
          : part.result;
      }
    }
  }
  return null;
}
