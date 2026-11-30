import type {
  ProviderChunk,
  ProviderRequest,
  ToolResultContent,
} from '@ayunis/inference';
import { mockTextResponse, mockToolCallResponse } from './mock-chunk-responses';

const SUMMARIZE_SELECTION_PROMPT = 'Summarize the selected Excel range.';
const CREATE_SPREADSHEET_PROMPT = 'Create a spreadsheet proposal in Excel.';
const READ_RANGE_TOOL = 'excel__read_range';
const CREATE_SPREADSHEET_TOOL = 'create_spreadsheet';
const READ_CALL_ID_PREFIX = 'mock-excel-read-';
const CREATE_CALL_ID_PREFIX = 'mock-excel-create-';
const SPREADSHEET_INPUT = {
  title: 'Department overview',
  columns: ['Department', 'Total', 'Forecast'],
  rows: [
    ['Planning', 42, '=B2*2'],
    ['Building', 18, '=B3*2'],
  ],
};

export function mockExcelToolResponse(
  request: ProviderRequest,
  userText: string,
): AsyncIterable<ProviderChunk> | null {
  if (
    userText === CREATE_SPREADSHEET_PROMPT &&
    request.tools.some((tool) => tool.name === CREATE_SPREADSHEET_TOOL)
  ) {
    return mockSpreadsheetResponse(request);
  }
  if (
    userText !== SUMMARIZE_SELECTION_PROMPT ||
    !request.tools.some((tool) => tool.name === READ_RANGE_TOOL)
  ) {
    return null;
  }
  const result = excelResultSinceLastUserMessage(request, READ_CALL_ID_PREFIX);
  return result
    ? mockTextResponse(rangeSummary(result.result))
    : mockToolCallResponse(READ_CALL_ID_PREFIX, READ_RANGE_TOOL, {
        target: 'selection',
      });
}

function mockSpreadsheetResponse(
  request: ProviderRequest,
): AsyncIterable<ProviderChunk> {
  const result = excelResultSinceLastUserMessage(
    request,
    CREATE_CALL_ID_PREFIX,
  );
  return result
    ? mockTextResponse('excel-spreadsheet-created')
    : mockToolCallResponse(
        CREATE_CALL_ID_PREFIX,
        CREATE_SPREADSHEET_TOOL,
        SPREADSHEET_INPUT,
      );
}

function excelResultSinceLastUserMessage(
  request: ProviderRequest,
  callIdPrefix: string,
): ToolResultContent | undefined {
  const lastUser = request.messages.findLastIndex(
    (message) => message.role === 'user',
  );
  return request.messages
    .slice(lastUser + 1)
    .flatMap((message) => message.content)
    .find(
      (part): part is ToolResultContent =>
        part.type === 'tool_result' && part.toolCallId.startsWith(callIdPrefix),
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
