import { mockTextResponse, mockToolCallResponse } from './mock-chunk-responses';
import type {
  ProviderChunk,
  ProviderRequest,
  ToolResultContent,
} from '@ayunis/inference';

const PROMPT = 'E2E read MCP file: ';
const FILE_TOOL_PREFIX = 'mcp__tool__file__';
const FILE_CALL_ID_PREFIX = 'mock-mcp-file-';
const READ_CALL_ID_PREFIX = 'mock-read-mcp-file-';
const FINISH_CALL_ID_PREFIX = 'mock-finish-mcp-file-';
const SOURCE_GET_TEXT = 'source_get_text';
const FINISH_ROUTINE = 'finish_routine';
const IMPORTED_SOURCE_ID = /imported as source ([0-9a-f-]{36})/;

/**
 * "E2E read MCP file: <file name>" calls the E2E MCP server's `file` tool,
 * which returns that file as a blob, then reads the source it was imported
 * as with `source_get_text` and answers `mcp-file-content::<text>`, or in a
 * routine calls `finish_routine`. A reply
 * `mcp-file-unreadable::<offered tools>::<result>` means the source tools did
 * not offer the file when the model was called again, as for a table.
 */
export function mockMcpFileResponse(
  request: ProviderRequest,
  userText: string,
): AsyncIterable<ProviderChunk> | null {
  if (!userText.startsWith(PROMPT)) return null;
  const results = toolResultsSinceLastUserMessage(request);
  const read = results.find(({ toolCallId }) =>
    toolCallId.startsWith(READ_CALL_ID_PREFIX),
  );
  if (read) {
    if (request.tools.some(({ name }) => name === FINISH_ROUTINE)) {
      return mockToolCallResponse(FINISH_CALL_ID_PREFIX, FINISH_ROUTINE, {});
    }
    return mockTextResponse(`mcp-file-content::${pageText(read.result)}`);
  }
  const imported = results.find(({ toolCallId }) =>
    toolCallId.startsWith(FILE_CALL_ID_PREFIX),
  );
  if (imported) return readImportedFile(request, imported.result);
  const tool = request.tools.find(({ name }) =>
    name.startsWith(FILE_TOOL_PREFIX),
  );
  if (!tool) return null;
  return mockToolCallResponse(FILE_CALL_ID_PREFIX, tool.name, {
    name: userText.slice(PROMPT.length),
  });
}

function readImportedFile(
  request: ProviderRequest,
  result: string,
): AsyncIterable<ProviderChunk> {
  const sourceId = IMPORTED_SOURCE_ID.exec(result)?.[1];
  const tool = request.tools.find(({ name }) => name === SOURCE_GET_TEXT);
  const offersSource =
    sourceId !== undefined &&
    tool !== undefined &&
    JSON.stringify(tool.parameters).includes(sourceId);
  if (!sourceId || !offersSource) {
    const offered = request.tools.map(({ name }) => name).join(',');
    return mockTextResponse(`mcp-file-unreadable::${offered}::${result}`);
  }
  return mockToolCallResponse(READ_CALL_ID_PREFIX, SOURCE_GET_TEXT, {
    sourceId,
  });
}

function toolResultsSinceLastUserMessage(
  request: ProviderRequest,
): ToolResultContent[] {
  const lastUser = request.messages.findLastIndex(
    (message) => message.role === 'user',
  );
  return request.messages
    .slice(lastUser + 1)
    .flatMap((message) => message.content)
    .filter((part): part is ToolResultContent => part.type === 'tool_result');
}

/** A `source_get_text` page is JSON; an error result is plain text. */
function pageText(result: string): string {
  try {
    const page = JSON.parse(result) as { text?: unknown };
    return typeof page.text === 'string' ? page.text : result;
  } catch {
    return result;
  }
}
