import type { ExcelWorkbookAdapter } from '@/features/excel-workbook/host/workbook-adapter';
import type {
  WorkbookSourceKind,
  WorkbookSourceSnapshotInput,
  WorkbookSourceSnapshotRegistry,
} from '@/features/excel-workbook/shared/model/workbook-source-snapshot';

export const EXCEL_READ_RANGE_TOOL = 'excel__read_range';
// Keep the pre-read cell budget aligned with Core's anonymous result ceiling;
// content-heavy cells still pass through the exact serialized payload check.
export const MAX_READ_ROWS = 500;
export const MAX_READ_COLUMNS = 100;
export const MAX_READ_CELLS = 500;
// Core anonymizes PII-bearing tool results after limiting them to 30,000
// characters. Refuse larger JSON here so Core never receives a partial object.
export const MAX_READ_PAYLOAD_CHARACTERS = 30_000;
export const A1_RANGE =
  /^\$?[A-Z]{1,3}\$?[1-9]\d*(?::\$?[A-Z]{1,3}\$?[1-9]\d*)?$/i;

export type ExcelReadTarget =
  | { readonly target: 'selection' }
  | { readonly target: 'table'; readonly tableName: string }
  | {
      readonly target: 'range';
      readonly address: string;
      readonly worksheetName?: string;
    }
  | { readonly target: 'used_range'; readonly worksheetName?: string };

export interface ExcelReadRangeDependencies {
  readonly adapter: ExcelWorkbookAdapter;
  readonly signal: AbortSignal;
  readonly snapshots: WorkbookSourceSnapshotRegistry;
}

interface ResolvedReadTarget {
  readonly target: ExcelReadTarget;
  readonly range: Excel.Range;
  readonly table?: Excel.Table;
}

interface ReadRangeSnapshot {
  readonly target: ExcelReadTarget;
  readonly worksheetName: string;
  readonly address: string;
  readonly rowIndex: number;
  readonly columnIndex: number;
  readonly rowCount: number;
  readonly columnCount: number;
  readonly values: readonly (readonly unknown[])[];
  readonly formulas: readonly (readonly unknown[])[];
  readonly text: readonly (readonly string[])[];
  readonly valueTypes: readonly (readonly string[])[];
  readonly tableHeadersVisible?: boolean;
  readonly tableId?: string;
}

class ExcelReadRangeError extends Error {
  constructor(
    readonly code: string,
    message: string,
  ) {
    super(message);
  }
}

function requiredString(
  params: Record<string, unknown>,
  name: 'tableName' | 'address',
): string {
  const value = params[name];
  if (typeof value === 'string' && value.length > 0) return value;
  throw new ExcelReadRangeError(
    'invalid_target',
    `The ${String(params.target)} target requires ${name}.`,
  );
}

function optionalString(
  params: Record<string, unknown>,
  name: 'worksheetName',
): string | undefined {
  const value = params[name];
  if (value === undefined || value === null) return;
  if (typeof value === 'string' && value.length > 0) return value;
  throw new ExcelReadRangeError(
    'invalid_target',
    `${name} must be a non-empty string.`,
  );
}

function requiredAddress(params: Record<string, unknown>): string {
  const address = requiredString(params, 'address');
  if (A1_RANGE.test(address)) return address;
  throw new ExcelReadRangeError(
    'invalid_target',
    'address must be an A1 cell or range such as A1:D20; pass the worksheet separately.',
  );
}

function parseReadTarget(params: Record<string, unknown>): ExcelReadTarget {
  switch (params.target) {
    case 'selection':
      return { target: 'selection' };
    case 'table':
      return {
        target: 'table',
        tableName: requiredString(params, 'tableName'),
      };
    case 'range': {
      const worksheetName = optionalString(params, 'worksheetName');
      return {
        target: 'range',
        address: requiredAddress(params),
        ...(worksheetName && { worksheetName }),
      };
    }
    case 'used_range': {
      const worksheetName = optionalString(params, 'worksheetName');
      return { target: 'used_range', ...(worksheetName && { worksheetName }) };
    }
    default:
      throw new ExcelReadRangeError(
        'invalid_target',
        'Choose selection, table, range, or used_range.',
      );
  }
}

function worksheetFor(
  workbook: Excel.Workbook,
  worksheetName?: string,
): Excel.Worksheet {
  return worksheetName
    ? workbook.worksheets.getItem(worksheetName)
    : workbook.worksheets.getActiveWorksheet();
}

export function resolveReadTarget(
  workbook: Excel.Workbook,
  target: ExcelReadTarget,
): ResolvedReadTarget {
  if (target.target === 'selection') {
    return { target, range: workbook.getSelectedRange() };
  }
  if (target.target === 'table') {
    const table = workbook.tables.getItem(target.tableName);
    return {
      target,
      table,
      range: table.getRange(),
    };
  }
  const worksheet = worksheetFor(workbook, target.worksheetName);
  const range =
    target.target === 'range'
      ? worksheet.getRange(target.address)
      : worksheet.getUsedRange(true);
  return { target, range };
}

function assertRangeIsReadable({ range }: ResolvedReadTarget): void {
  if (String(range.worksheet.visibility) !== 'Visible') {
    throw new ExcelReadRangeError(
      'hidden_worksheet',
      'The requested worksheet is hidden. Open a visible worksheet or table and try again.',
    );
  }
  if (
    range.rowCount > MAX_READ_ROWS ||
    range.columnCount > MAX_READ_COLUMNS ||
    range.cellCount > MAX_READ_CELLS
  ) {
    throw new ExcelReadRangeError(
      'range_too_large',
      `The requested range is ${range.rowCount} rows by ${range.columnCount} columns (${range.cellCount} cells). The limit is ${MAX_READ_ROWS} rows, ${MAX_READ_COLUMNS} columns, and ${MAX_READ_CELLS} cells. Select a smaller range or name a smaller table.`,
    );
  }
}

function loadRangeMetadata(resolved: ResolvedReadTarget): ResolvedReadTarget {
  resolved.range.load([
    'address',
    'rowCount',
    'columnCount',
    'cellCount',
    'rowIndex',
    'columnIndex',
  ]);
  resolved.range.worksheet.load(['name', 'visibility']);
  resolved.table?.load('id,showHeaders');
  return resolved;
}

function loadRangeData({ range }: ResolvedReadTarget): void {
  range.load(['values', 'formulas', 'text', 'valueTypes']);
}

function snapshotRange({
  target,
  range,
  table,
}: ResolvedReadTarget): ReadRangeSnapshot {
  return {
    target,
    worksheetName: range.worksheet.name,
    address: range.address,
    rowIndex: range.rowIndex,
    columnIndex: range.columnIndex,
    rowCount: range.rowCount,
    columnCount: range.columnCount,
    values: range.values,
    formulas: range.formulas,
    text: range.text,
    valueTypes: range.valueTypes,
    ...(table && { tableHeadersVisible: table.showHeaders }),
    ...(table && { tableId: table.id }),
  };
}

type CellType = 'blank' | 'string' | 'number' | 'boolean' | 'error' | 'unknown';

function cellType(valueType: string): CellType {
  if (valueType === 'Empty') return 'blank';
  if (valueType === 'String') return 'string';
  if (valueType === 'Integer' || valueType === 'Double') return 'number';
  if (valueType === 'Boolean') return 'boolean';
  if (valueType === 'Error') return 'error';
  return 'unknown';
}

function cellValue(
  type: CellType,
  value: unknown,
  displayText: string,
): string | number | boolean | null {
  let normalized: string | number | boolean | null = displayText;
  if (type === 'blank') {
    normalized = null;
  } else if (
    typeof value === 'string' ||
    typeof value === 'number' ||
    typeof value === 'boolean'
  ) {
    normalized = value;
  }
  return normalized;
}

function normalizeCell(
  value: unknown,
  formula: unknown,
  displayText: string,
  valueType: string,
) {
  const type = cellType(valueType);
  return {
    type,
    value: cellValue(type, value, displayText),
    displayText,
    ...(typeof formula === 'string' &&
      formula.startsWith('=') &&
      formula !== value && { formula }),
  };
}

function normalizedCells(snapshot: ReadRangeSnapshot) {
  const cells = snapshot.values.map((row, rowIndex) =>
    row.map((value, columnIndex) =>
      normalizeCell(
        value,
        snapshot.formulas[rowIndex]?.[columnIndex],
        snapshot.text[rowIndex]?.[columnIndex] ?? '',
        snapshot.valueTypes[rowIndex]?.[columnIndex] ?? 'Unknown',
      ),
    ),
  );
  return snapshot.target.target === 'used_range' &&
    cells.every((row) => row.every((cell) => cell.type === 'blank'))
    ? []
    : cells;
}

export function normalizeReadRange(snapshot: ReadRangeSnapshot) {
  const cells = normalizedCells(snapshot);
  const hasTableHeaders =
    snapshot.target.target === 'table' &&
    snapshot.tableHeadersVisible !== false;
  const headers = hasTableHeaders
    ? (cells.shift()?.map((cell) => cell.displayText) ?? [])
    : undefined;
  const columns = cells.at(0)?.length ?? headers?.length ?? 0;
  return {
    tool: EXCEL_READ_RANGE_TOOL,
    target: snapshot.target,
    worksheetName: snapshot.worksheetName,
    address: snapshot.address,
    dimensions: {
      rows: cells.length,
      columns,
      cells: cells.length * columns,
    },
    ...(headers && { headers, headerRow: snapshot.rowIndex + 1 }),
    cells,
  };
}

function serializeResult(
  result: ReturnType<typeof normalizeReadRange> & {
    readonly sourceSnapshotId?: string;
  },
): string {
  const payload = JSON.stringify(result);
  if (payload.length > MAX_READ_PAYLOAD_CHARACTERS) {
    throw new ExcelReadRangeError(
      'payload_too_large',
      `The requested range produces ${payload.length} characters, above the ${MAX_READ_PAYLOAD_CHARACTERS}-character limit. Select a smaller range or name a smaller table.`,
    );
  }
  return payload;
}

function sourceKind(target: ExcelReadTarget): WorkbookSourceKind {
  if (target.target === 'table') return 'table';
  return target.target === 'used_range' ? 'used_range' : 'fixed';
}

function sourceSnapshotInput(
  snapshot: ReadRangeSnapshot,
): WorkbookSourceSnapshotInput {
  return {
    kind: sourceKind(snapshot.target),
    worksheetName: snapshot.worksheetName,
    address: snapshot.address,
    rowIndex: snapshot.rowIndex,
    columnIndex: snapshot.columnIndex,
    rowCount: snapshot.rowCount,
    columnCount: snapshot.columnCount,
    values: snapshot.values,
    formulas: snapshot.formulas,
    ...(snapshot.target.target === 'table' && {
      tableName: snapshot.target.tableName,
      tableId: snapshot.tableId,
      tableHeadersVisible: snapshot.tableHeadersVisible,
    }),
  };
}

function captureAndSerialize(
  snapshot: ReadRangeSnapshot,
  snapshots: WorkbookSourceSnapshotRegistry,
): string {
  const sourceSnapshotId = snapshots.capture(sourceSnapshotInput(snapshot));
  try {
    return serializeResult({
      ...normalizeReadRange(snapshot),
      sourceSnapshotId,
    });
  } catch (error) {
    snapshots.delete(sourceSnapshotId);
    throw error;
  }
}

function errorResult(error: unknown): string {
  const readError =
    error instanceof ExcelReadRangeError
      ? error
      : new ExcelReadRangeError(
          'excel_read_failed',
          'Excel could not read the requested target. Check the worksheet, table, or address and try again.',
        );
  return JSON.stringify({
    tool: EXCEL_READ_RANGE_TOOL,
    error: { code: readError.code, message: readError.message },
  });
}

export async function executeExcelReadRange(
  params: Record<string, unknown>,
  { adapter, signal, snapshots }: ExcelReadRangeDependencies,
): Promise<string> {
  try {
    const target = parseReadTarget(params);
    return await adapter.runRead({
      loadMetadata: (context) => {
        signal.throwIfAborted();
        return loadRangeMetadata(resolveReadTarget(context.workbook, target));
      },
      validateMetadata: (resolved) => {
        signal.throwIfAborted();
        assertRangeIsReadable(resolved);
      },
      loadData: (resolved) => {
        signal.throwIfAborted();
        loadRangeData(resolved);
      },
      project: (resolved) =>
        captureAndSerialize(snapshotRange(resolved), snapshots),
    });
  } catch (error) {
    if (signal.aborted) throw error;
    return errorResult(error);
  }
}
