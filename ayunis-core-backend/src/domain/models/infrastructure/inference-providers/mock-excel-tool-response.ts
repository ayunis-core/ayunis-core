import type {
  ProviderChunk,
  ProviderRequest,
  ToolResultContent,
} from '@ayunis/inference';
import { mockTextResponse, mockToolCallResponse } from './mock-chunk-responses';

const SUMMARIZE_SELECTION_PROMPT = 'Summarize the selected Excel range.';
const CREATE_SPREADSHEET_PROMPT = 'Create a spreadsheet proposal in Excel.';
const EDIT_WORKSHEET_PROMPT = 'Tidy up the Overview worksheet in Excel.';
const DELETE_WORKSHEET_PROMPT = 'Delete the Archive worksheet in Excel.';
type TransformTarget =
  | { target: 'selection' }
  | { target: 'table'; tableName: string }
  | { target: 'range'; worksheetName: string; address: string };

const READ_RANGE_TOOL = 'excel__read_range';
const CREATE_SPREADSHEET_TOOL = 'create_spreadsheet';
const EDIT_WORKSHEET_TOOL = 'excel__edit_worksheet';
const EDIT_CALL_ID_PREFIX = 'mock-excel-edit-';
const DELETE_WORKSHEET_TOOL = 'excel__delete_worksheet';
const DELETE_CALL_ID_PREFIX = 'mock-excel-delete-';
const EDIT_WORKSHEET_INPUT = {
  worksheetName: 'Overview',
  cells: { address: 'D6:E6', values: [['Infrastructure', 43]] },
  columnWidths: [{ columns: 'D:E', width: 96 }],
  newName: 'Overview 2026',
};
const READ_CALL_ID_PREFIX = 'mock-excel-read-';
const CREATE_CALL_ID_PREFIX = 'mock-excel-create-';
const TRANSFORM_READ_CALL_ID_PREFIX = 'mock-excel-transform-read-';
const TRANSFORM_CREATE_CALL_ID_PREFIX = 'mock-excel-transform-create-';
const SPREADSHEET_INPUT = {
  title: 'Department overview',
  columns: ['Department', 'Total', 'Forecast'],
  rows: [
    ['Planning', 42, '=B2*2'],
    ['Building', 18, '=B3*2'],
  ],
};
const TRANSFORM_INPUT = {
  title: 'Categorized departments',
  columns: [
    'Department',
    'Total',
    'Approved',
    'Text',
    'Check',
    'Office',
    'Region',
    'Priority',
    'Category',
  ],
  rows: [
    [
      'Planning',
      42,
      true,
      'TRUE',
      '=C2',
      'HQ',
      'North',
      'High',
      '=IF(B2>40,"Administration","Operations")',
    ],
    [
      'Building',
      18,
      false,
      '01067',
      '=C3',
      'Branch',
      'South',
      'Low',
      'Operations',
    ],
  ],
};

interface TransformScenario {
  target: TransformTarget;
  input: typeof TRANSFORM_INPUT;
}

const TRANSFORM_SCENARIOS = new Map<string, TransformScenario>([
  [
    'Categorize the selected Excel range.',
    { target: { target: 'selection' }, input: TRANSFORM_INPUT },
  ],
  [
    'Add a Category column to the ServiceRequests Excel table.',
    {
      target: { target: 'table', tableName: 'ServiceRequests' },
      input: TRANSFORM_INPUT,
    },
  ],
  [
    'Rename Planning to Infrastructure in Overview!D5:G8.',
    {
      target: { target: 'range', worksheetName: 'Overview', address: 'D5:G8' },
      input: {
        title: 'Department names',
        columns: ['Department', 'Total', 'Approved', 'Forecast'],
        rows: [
          ['Infrastructure', 42, true, '=E6*2'],
          ['Building', 18, false, '=E7*2'],
          ['Parks', 7, true, '=E8*2'],
        ],
      },
    },
  ],
]);

export function mockExcelToolResponse(
  request: ProviderRequest,
  userText: string,
): AsyncIterable<ProviderChunk> | null {
  const transform = TRANSFORM_SCENARIOS.get(userText);
  if (
    transform &&
    request.tools.some((tool) => tool.name === READ_RANGE_TOOL) &&
    request.tools.some((tool) => tool.name === CREATE_SPREADSHEET_TOOL)
  ) {
    return mockTransformResponse(request, transform);
  }
  const edit = mockEditWorksheetResponse(request, userText);
  if (edit) return edit;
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

function mockEditWorksheetResponse(
  request: ProviderRequest,
  userText: string,
): AsyncIterable<ProviderChunk> | null {
  if (
    userText === DELETE_WORKSHEET_PROMPT &&
    request.tools.some((tool) => tool.name === DELETE_WORKSHEET_TOOL)
  ) {
    return mockToolCallResponse(DELETE_CALL_ID_PREFIX, DELETE_WORKSHEET_TOOL, {
      worksheetName: 'Archive',
    });
  }
  return userText === EDIT_WORKSHEET_PROMPT &&
    request.tools.some((tool) => tool.name === EDIT_WORKSHEET_TOOL)
    ? mockToolCallResponse(
        EDIT_CALL_ID_PREFIX,
        EDIT_WORKSHEET_TOOL,
        EDIT_WORKSHEET_INPUT,
      )
    : null;
}

function mockTransformResponse(
  request: ProviderRequest,
  { target, input }: TransformScenario,
): AsyncIterable<ProviderChunk> {
  const created = excelResultSinceLastUserMessage(
    request,
    TRANSFORM_CREATE_CALL_ID_PREFIX,
  );
  if (created) return mockTextResponse('excel-transformation-created');
  const read = excelResultSinceLastUserMessage(
    request,
    TRANSFORM_READ_CALL_ID_PREFIX,
  );
  const sourceSnapshotId = read && snapshotIdFrom(read.result);
  return sourceSnapshotId
    ? mockToolCallResponse(
        TRANSFORM_CREATE_CALL_ID_PREFIX,
        CREATE_SPREADSHEET_TOOL,
        { ...input, source_snapshot_id: sourceSnapshotId },
      )
    : mockToolCallResponse(
        TRANSFORM_READ_CALL_ID_PREFIX,
        READ_RANGE_TOOL,
        target,
      );
}

function snapshotIdFrom(result: string): string | null {
  try {
    const parsed: unknown = JSON.parse(result);
    if (typeof parsed !== 'object' || parsed === null) return null;
    const sourceSnapshotId = (parsed as Record<string, unknown>)
      .sourceSnapshotId;
    return typeof sourceSnapshotId === 'string' ? sourceSnapshotId : null;
  } catch {
    return null;
  }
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
