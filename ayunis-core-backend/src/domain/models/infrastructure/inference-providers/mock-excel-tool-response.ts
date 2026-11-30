import type {
  ProviderChunk,
  ProviderRequest,
  ToolResultContent,
} from '@ayunis/inference';
import { mockTextResponse, mockToolCallResponse } from './mock-chunk-responses';

const SUMMARIZE_SELECTION_PROMPT = 'Summarize the selected Excel range.';
const READ_RANGE_TOOL = 'excel__read_range';
const CALL_ID_PREFIX = 'mock-excel-';

export function mockExcelToolResponse(
  request: ProviderRequest,
  userText: string,
): AsyncIterable<ProviderChunk> | null {
  if (
    userText !== SUMMARIZE_SELECTION_PROMPT ||
    !request.tools.some((tool) => tool.name === READ_RANGE_TOOL)
  ) {
    return null;
  }
  const result = excelResultSinceLastUserMessage(request);
  return result
    ? mockTextResponse(rangeSummary(result.result))
    : mockToolCallResponse(CALL_ID_PREFIX, READ_RANGE_TOOL, {
        target: 'selection',
      });
}

function excelResultSinceLastUserMessage(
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

function rangeSummary(result: string): string {
  try {
    const range: unknown = JSON.parse(result);
    if (isRangeResult(range)) {
      return `excel-summary::${range.address}::${range.dimensions.cells} cells`;
    }
  } catch {
    return `excel-summary::${result}`;
  }
  return `excel-summary::${result}`;
}

function isRangeResult(
  range: unknown,
): range is { address: string; dimensions: { cells: number } } {
  if (typeof range !== 'object' || range === null) return false;
  const record = range as Record<string, unknown>;
  const dimensions = record.dimensions;
  return (
    typeof record.address === 'string' &&
    typeof dimensions === 'object' &&
    dimensions !== null &&
    typeof (dimensions as Record<string, unknown>).cells === 'number'
  );
}
