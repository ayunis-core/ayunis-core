export const SPREADSHEET_CONTENT_FORMAT = 'spreadsheet-v1';
export const MAX_SPREADSHEET_COLUMNS = 100;
export const MAX_SPREADSHEET_ROWS = 5_000;
export const MAX_SPREADSHEET_FORMULA_LENGTH = 500;

export type SpreadsheetCell = string | number | boolean | null;

export interface SpreadsheetGrid {
  columns: string[];
  rows: SpreadsheetCell[][];
}

export interface SpreadsheetContentV1 extends SpreadsheetGrid {
  format: typeof SPREADSHEET_CONTENT_FORMAT;
}

export type SpreadsheetFormatErrorCode =
  | 'invalid_json'
  | 'invalid_object'
  | 'invalid_format'
  | 'invalid_columns'
  | 'too_many_columns'
  | 'invalid_rows'
  | 'too_many_rows'
  | 'invalid_row'
  | 'non_canonical_row'
  | 'invalid_cell'
  | 'formula_too_long';

export class SpreadsheetFormatError extends Error {
  constructor(
    readonly code: SpreadsheetFormatErrorCode,
    message: string,
  ) {
    super(message);
    this.name = 'SpreadsheetFormatError';
  }
}

export interface ParseSpreadsheetOptions {
  readonly requireCanonicalRows?: boolean;
}

export interface ParsedSpreadsheetContent {
  readonly data: SpreadsheetGrid;
  readonly isValid: boolean;
}

const EMPTY_CONTENT: SpreadsheetGrid = { columns: [], rows: [] };

export function isFormulaCell(cell: SpreadsheetCell): cell is string {
  return typeof cell === 'string' && cell.startsWith('=');
}

function isSpreadsheetCell(value: unknown): value is SpreadsheetCell {
  return (
    value === null ||
    typeof value === 'string' ||
    typeof value === 'boolean' ||
    (typeof value === 'number' && Number.isFinite(value))
  );
}

function parseObject(raw: string): Record<string, unknown> {
  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch {
    throw new SpreadsheetFormatError(
      'invalid_json',
      'content is not valid JSON',
    );
  }
  if (typeof parsed !== 'object' || parsed === null || Array.isArray(parsed)) {
    throw new SpreadsheetFormatError(
      'invalid_object',
      'content must be a JSON object',
    );
  }
  return parsed as Record<string, unknown>;
}

function validateColumns(
  value: unknown,
  allowEmpty = false,
): asserts value is string[] {
  if (!Array.isArray(value) || (!allowEmpty && value.length === 0)) {
    throw new SpreadsheetFormatError(
      'invalid_columns',
      'columns must be a non-empty array',
    );
  }
  if (value.length > MAX_SPREADSHEET_COLUMNS) {
    throw new SpreadsheetFormatError(
      'too_many_columns',
      `column count (${value.length}) exceeds maximum (${MAX_SPREADSHEET_COLUMNS})`,
    );
  }
  if (value.some((column) => typeof column !== 'string')) {
    throw new SpreadsheetFormatError(
      'invalid_columns',
      'column headers must be strings',
    );
  }
}

function validateCell(cell: unknown, rowIndex: number): void {
  if (!isSpreadsheetCell(cell)) {
    throw new SpreadsheetFormatError(
      'invalid_cell',
      `row ${rowIndex} contains an invalid cell; cells must be strings, finite numbers, booleans, or null`,
    );
  }
  if (isFormulaCell(cell) && cell.length > MAX_SPREADSHEET_FORMULA_LENGTH) {
    throw new SpreadsheetFormatError(
      'formula_too_long',
      `row ${rowIndex} contains a formula longer than ${MAX_SPREADSHEET_FORMULA_LENGTH} characters`,
    );
  }
}

function validateRows(
  value: unknown,
  columnCount: number,
  options: ParseSpreadsheetOptions,
): asserts value is SpreadsheetCell[][] {
  if (!Array.isArray(value)) {
    throw new SpreadsheetFormatError('invalid_rows', 'rows must be an array');
  }
  if (value.length > MAX_SPREADSHEET_ROWS) {
    throw new SpreadsheetFormatError(
      'too_many_rows',
      `row count (${value.length}) exceeds maximum (${MAX_SPREADSHEET_ROWS})`,
    );
  }
  value.forEach((row: unknown, index) => {
    if (!Array.isArray(row)) {
      throw new SpreadsheetFormatError(
        'invalid_row',
        `row ${index} must be an array`,
      );
    }
    if (options.requireCanonicalRows && row.length !== columnCount) {
      throw new SpreadsheetFormatError(
        'non_canonical_row',
        `row ${index} must contain exactly ${columnCount} cells`,
      );
    }
    row.forEach((cell) => validateCell(cell, index));
  });
}

export function parseSpreadsheetContent(
  raw: string,
  options: ParseSpreadsheetOptions = {},
): SpreadsheetContentV1 {
  const candidate = parseObject(raw);
  if (candidate.format !== SPREADSHEET_CONTENT_FORMAT) {
    throw new SpreadsheetFormatError(
      'invalid_format',
      `format must be '${SPREADSHEET_CONTENT_FORMAT}'`,
    );
  }
  validateColumns(candidate.columns);
  validateRows(candidate.rows, candidate.columns.length, options);
  return {
    format: SPREADSHEET_CONTENT_FORMAT,
    columns: candidate.columns,
    rows: candidate.rows,
  };
}

function normalizeRow(row: unknown, columnCount: number): SpreadsheetCell[] {
  const cells = Array.isArray(row) ? row : [];
  return Array.from({ length: columnCount }, (_, index) => {
    const cell: unknown = cells[index];
    return isSpreadsheetCell(cell) ? cell : null;
  });
}

export function parseSpreadsheetContentLenient(
  raw: string,
): ParsedSpreadsheetContent {
  try {
    const candidate = parseObject(raw);
    if (candidate.format !== SPREADSHEET_CONTENT_FORMAT) {
      return { data: EMPTY_CONTENT, isValid: false };
    }
    const columns = candidate.columns;
    validateColumns(columns, true);
    if (!Array.isArray(candidate.rows)) {
      return { data: EMPTY_CONTENT, isValid: false };
    }
    if (candidate.rows.length > MAX_SPREADSHEET_ROWS) {
      return { data: EMPTY_CONTENT, isValid: false };
    }
    return {
      data: {
        columns,
        rows: candidate.rows.map((row) => normalizeRow(row, columns.length)),
      },
      isValid: true,
    };
  } catch {
    return { data: EMPTY_CONTENT, isValid: false };
  }
}

function canonicalizeRows(grid: SpreadsheetGrid): SpreadsheetCell[][] {
  return grid.rows.map((row) =>
    Array.from(
      { length: grid.columns.length },
      (_, index) => row[index] ?? null,
    ),
  );
}

export function serializeSpreadsheetContent(grid: SpreadsheetGrid): string {
  validateColumns(grid.columns);
  validateRows(grid.rows, grid.columns.length, {});
  return encodeSpreadsheetDraft({
    columns: grid.columns,
    rows: canonicalizeRows(grid),
  });
}

// The web editor submits drafts to the backend for validation.
export function encodeSpreadsheetDraft(grid: SpreadsheetGrid): string {
  return JSON.stringify({
    format: SPREADSHEET_CONTENT_FORMAT,
    columns: grid.columns,
    rows: grid.rows,
  });
}
