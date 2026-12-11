import type { SpreadsheetCell } from '@ayunis/spreadsheet-format';
import { A1_RANGE } from '@/features/excel-workbook/tools/read-range/lib/read-range';

export const EXCEL_EDIT_WORKSHEET_TOOL = 'excel__edit_worksheet';
export const EXCEL_DELETE_WORKSHEET_TOOL = 'excel__delete_worksheet';
// The result Core stores for a client-handled call that passed validation
// (`EXTERNAL_TOOL_RESULT` in the runs module). A rejected call stores its
// validation error instead and must not become reviewable in the pane.
const ACCEPTED_CALL_RESULT = 'Tool execution is handled externally';

export type ToolCallOutcome = 'pending' | 'accepted' | 'rejected';

export function toolCallOutcome(result: string | undefined): ToolCallOutcome {
  if (result === undefined) return 'pending';
  return result === ACCEPTED_CALL_RESULT ? 'accepted' : 'rejected';
}

export type ColumnWidthChange =
  | { readonly columns: string; readonly width: number }
  | { readonly columns: string; readonly autofit: true };

export interface WorksheetEdit {
  readonly worksheetName: string;
  readonly cells?: {
    readonly address: string;
    readonly values: readonly (readonly SpreadsheetCell[])[];
  };
  readonly columnWidths?: readonly ColumnWidthChange[];
  readonly newName?: string;
}

const PII_TOKEN_START = '{{pii:';
// The backend enforces the same limits; a call it rejected still renders,
// so the pane never trusts the persisted parameters.
const MAX_EDIT_CELLS = 500;
const MAX_EDIT_COLUMNS = 100;
const MAX_COLUMN_WIDTH_POINTS = 1000;
const COLUMN_SPAN = /^\$?[A-Z]{1,3}(?::\$?[A-Z]{1,3})?$/i;
const WORKSHEET_NAME = /^[^'[\]:*?/\\][^[\]:*?/\\]{0,30}$/;

function columnIndex(letters: string): number {
  return (
    [...letters.replace('$', '').toUpperCase()].reduce(
      (total, letter) => total * 26 + letter.charCodeAt(0) - 64,
      0,
    ) - 1
  );
}

export function columnIndexes(columns: string): number[] {
  const [first, last = first] = columns.split(':').map(columnIndex);
  const start = Math.min(first, last);
  return Array.from(
    { length: Math.abs(last - first) + 1 },
    (_, offset) => start + offset,
  );
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function isCell(value: unknown): value is SpreadsheetCell {
  return (
    value === null || ['string', 'number', 'boolean'].includes(typeof value)
  );
}

function parseCells(value: unknown): WorksheetEdit['cells'] | null {
  if (
    !isRecord(value) ||
    typeof value.address !== 'string' ||
    !A1_RANGE.test(value.address)
  ) {
    return null;
  }
  const { values } = value;
  if (
    !Array.isArray(values) ||
    values.length === 0 ||
    !values.every(
      (row): row is SpreadsheetCell[] =>
        Array.isArray(row) && row.length > 0 && row.every(isCell),
    )
  ) {
    return null;
  }
  if (values.flat().length > MAX_EDIT_CELLS) return null;
  return { address: value.address, values };
}

function parseColumnWidth(value: unknown): ColumnWidthChange | null {
  if (
    !isRecord(value) ||
    typeof value.columns !== 'string' ||
    !COLUMN_SPAN.test(value.columns)
  ) {
    return null;
  }
  const { width } = value;
  const autofit = value.autofit === true;
  // Exactly one of them, as the backend requires; strict providers send
  // `null` for the omitted one.
  if (width === undefined || width === null) {
    return autofit ? { columns: value.columns, autofit: true } : null;
  }
  return !autofit && isColumnWidth(width)
    ? { columns: value.columns, width }
    : null;
}

function isColumnWidth(width: unknown): width is number {
  return (
    typeof width === 'number' && width > 0 && width <= MAX_COLUMN_WIDTH_POINTS
  );
}

function parseColumnWidths(
  value: unknown,
): readonly ColumnWidthChange[] | null {
  if (!Array.isArray(value) || value.length === 0) return null;
  const changes = value.map(parseColumnWidth);
  if (!changes.every((change) => change !== null)) return null;
  const columns = changes.flatMap((change) => columnIndexes(change.columns));
  return columns.length <= MAX_EDIT_COLUMNS ? changes : null;
}

/**
 * The backend validated the call; this only guards the rendered card against
 * a streaming or malformed persisted call. Unknown shapes are not editable.
 */
export function parseWorksheetEdit(
  params: Record<string, unknown>,
): WorksheetEdit | null {
  const worksheetName = parseName(params.worksheetName);
  const cells = optional(params.cells, parseCells);
  const columnWidths = optional(params.columnWidths, parseColumnWidths);
  const newName = optional(params.newName, parseName);
  if (
    worksheetName === null ||
    cells === null ||
    columnWidths === null ||
    newName === null
  ) {
    return null;
  }
  if (!cells && !columnWidths && newName === undefined) return null;
  return { worksheetName, cells, columnWidths, newName };
}

/** Excel's worksheet-name rules, checked once anonymization is resolved. */
export function isValidWorksheetName(name: string): boolean {
  return (
    WORKSHEET_NAME.test(name) &&
    !name.endsWith("'") &&
    name.trim().toLowerCase() !== 'history'
  );
}

function parseName(value: unknown): string | null {
  return typeof value === 'string' && value !== '' ? value : null;
}

function optional<T>(
  value: unknown,
  parse: (value: unknown) => T | null,
): T | null | undefined {
  // Strict providers send `null` for omitted optional parameters.
  return value === undefined || value === null ? undefined : parse(value);
}

/**
 * Anonymous chats show the model `{{pii:…}}` tokens. The workbook must get
 * the original values, and never a token the pane cannot resolve.
 */
export function resolveWorksheetEditPii(
  edit: WorksheetEdit,
  resolve: (text: string) => string,
): WorksheetEdit | null {
  const unresolved: string[] = [];
  const text = (value: string) => {
    // Resolving a token inside a formula would let it carry the original
    // value to wherever the formula points.
    if (value.startsWith('=') && value.includes(PII_TOKEN_START)) {
      unresolved.push(value);
      return value;
    }
    const resolved = resolve(value);
    if (resolved.includes(PII_TOKEN_START)) unresolved.push(resolved);
    return resolved;
  };
  const resolved: WorksheetEdit = {
    ...edit,
    worksheetName: text(edit.worksheetName),
    ...(edit.cells && {
      cells: {
        address: edit.cells.address,
        values: edit.cells.values.map((row) =>
          row.map((cell) => (typeof cell === 'string' ? text(cell) : cell)),
        ),
      },
    }),
    ...(edit.newName !== undefined && { newName: text(edit.newName) }),
  };
  return unresolved.length > 0 ? null : resolved;
}

export function worksheetToDelete(
  params: Record<string, unknown>,
): string | null {
  return parseName(params.worksheetName);
}

export function resolveWorksheetName(
  name: string,
  resolve: (text: string) => string,
): string | null {
  const resolved = resolve(name);
  return resolved.includes(PII_TOKEN_START) ? null : resolved;
}
