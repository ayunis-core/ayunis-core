import {
  activatableIntegrations,
  mockActivateMcpFirst,
} from './mock-activate-mcp-response';
import { mockTextResponse, mockToolCallResponse } from './mock-chunk-responses';
import type {
  ProviderChunk,
  ProviderRequest,
  ToolResultContent,
} from '@ayunis/inference';

const MCP_ECHO_SCRIPTS = [
  {
    prompt: 'E2E call MCP echo: ',
    toolPrefix: 'mcp__tool__echo__',
    args: (text: string) => ({ text }),
  },
  {
    prompt: 'E2E call MCP echo file: ',
    toolPrefix: 'mcp__tool__echo_file__',
    args: (sourceId: string) => ({ file: sourceId }),
  },
];
const CALL_ID_PREFIX = 'mock-mcp-echo-';

/**
 * Calls the offered `echo` (or `echo_file`, with a chat file's source ID)
 * tool of the E2E MCP server with the text after the trigger, then answers
 * with the text of that call's result once it is in the history, so a reply
 * proves the tool really ran (or how it was settled). Without the tool it
 * first activates the integrations `activate_mcp` offers whose name the
 * message contains; when none is offered or the tool is still missing
 * afterwards, it answers `mcp-tool-unavailable::activatable=<keys>` with
 * the integrations the run could activate (`none` for an empty list).
 */
export function mockMcpToolResponse(
  request: ProviderRequest,
  userText: string,
): AsyncIterable<ProviderChunk> | null {
  const script = MCP_ECHO_SCRIPTS.find(({ prompt }) =>
    userText.startsWith(prompt),
  );
  if (!script) return null;
  const result = echoResultSinceLastUserMessage(request);
  if (result) {
    return mockTextResponse(`mcp-tool-result::${resultText(result.result)}`);
  }
  const tool = request.tools.find((offered) =>
    offered.name.startsWith(script.toolPrefix),
  );
  if (!tool) {
    return (
      mockActivateMcpFirst(request, userText) ??
      mockTextResponse(
        `mcp-tool-unavailable::activatable=${activatableIntegrations(request).join(',') || 'none'}`,
      )
    );
  }
  return mockToolCallResponse(
    CALL_ID_PREFIX,
    tool.name,
    script.args(userText.slice(script.prompt.length)),
  );
}

function echoResultSinceLastUserMessage(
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

/** MCP results arrive as JSON content blocks; other results (errors, rejections) are plain text. */
function resultText(result: string): string {
  try {
    const blocks: unknown = JSON.parse(result);
    if (Array.isArray(blocks)) {
      return blocks
        .map((block: { text?: unknown }) =>
          typeof block.text === 'string' ? block.text : '',
        )
        .join('');
    }
  } catch {
    // Not JSON: use the result as it is.
  }
  return result;
}
