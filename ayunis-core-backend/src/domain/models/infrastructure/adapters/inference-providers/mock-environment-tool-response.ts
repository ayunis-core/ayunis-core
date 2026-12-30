import type {
  ProviderChunk,
  ProviderRequest,
  ToolResultContent,
} from '@ayunis/inference';
import { mockTextResponse, mockToolCallResponse } from './mock-chunk-responses';

const USE_PROMPT = 'E2E use environment: ';
const SHOW_INSTRUCTIONS_PROMPT = 'E2E show environment instructions';
const TOOL_PREFIX = 'environment__';
const CALL_ID_PREFIX = 'mock-environment-tool-';
const NOTICES = [
  ['unavailable', '<remote_environment_unavailable>'],
  ['offline', '<remote_environment_offline>'],
] as const;
const ENVIRONMENT_SECTION =
  /<remote_environment name=[\s\S]*?<\/remote_environment>/;

interface EnvironmentToolCall {
  tool: string;
  arguments: Record<string, unknown>;
  /** Streams `environment-tool-pending` and waits this long before the call. */
  pauseMs?: number;
}

/**
 * "E2E use environment: {"tool": …, "arguments": {…}, "pauseMs"?: …}" calls
 * that tool of the chat's remote environment and then answers with its
 * result: `environment-tool-result::<result>`. Without the tool it answers
 * `environment-tool-unavailable::notice=<unavailable|offline|none>`, naming
 * what the system prompt says about the attached environment. With
 * `pauseMs` it first streams `environment-tool-pending` and holds the call
 * back, so a test can change the environment after the run was assembled.
 *
 * "E2E show environment instructions" answers
 * `environment-instructions::<section>` with the system prompt's
 * `<remote_environment>` section (`none` without one).
 */
export function mockEnvironmentToolResponse(
  request: ProviderRequest,
  userText: string,
): AsyncIterable<ProviderChunk> | null {
  if (userText.startsWith(SHOW_INSTRUCTIONS_PROMPT)) {
    const section = ENVIRONMENT_SECTION.exec(request.instructions)?.[0];
    return mockTextResponse(`environment-instructions::${section ?? 'none'}`);
  }
  const call = parseCall(userText);
  if (!call) return null;
  const result = callResultSinceLastUserMessage(request);
  if (result) {
    return mockTextResponse(`environment-tool-result::${result.result}`);
  }
  const name = `${TOOL_PREFIX}${call.tool}`;
  if (!request.tools.some((tool) => tool.name === name)) {
    const notice =
      NOTICES.find(([, tag]) => request.instructions.includes(tag))?.[0] ??
      'none';
    return mockTextResponse(`environment-tool-unavailable::notice=${notice}`);
  }
  return call.pauseMs
    ? pausedToolCall(name, call.arguments, call.pauseMs)
    : mockToolCallResponse(CALL_ID_PREFIX, name, call.arguments);
}

function parseCall(userText: string): EnvironmentToolCall | null {
  if (!userText.startsWith(USE_PROMPT)) return null;
  try {
    const value: unknown = JSON.parse(userText.slice(USE_PROMPT.length));
    if (typeof value !== 'object' || value === null) return null;
    const { tool, arguments: args, pauseMs } = value as Record<string, unknown>;
    if (typeof tool !== 'string' || typeof args !== 'object' || !args) {
      return null;
    }
    return {
      tool,
      arguments: args as Record<string, unknown>,
      ...(typeof pauseMs === 'number' && { pauseMs }),
    };
  } catch {
    return null;
  }
}

async function* pausedToolCall(
  name: string,
  args: Record<string, unknown>,
  pauseMs: number,
): AsyncIterable<ProviderChunk> {
  yield { textDelta: 'environment-tool-pending' };
  await new Promise((resolve) => setTimeout(resolve, pauseMs));
  yield* mockToolCallResponse(CALL_ID_PREFIX, name, args);
}

function callResultSinceLastUserMessage(
  request: ProviderRequest,
): ToolResultContent | undefined {
  const lastUser = request.messages.findLastIndex(
    (message) => message.role === 'user',
  );
  return request.messages
    .slice(lastUser + 1)
    .flatMap((message) => message.content)
    .find(
      (part): part is ToolResultContent =>
        part.type === 'tool_result' &&
        part.toolCallId.startsWith(CALL_ID_PREFIX),
    );
}
