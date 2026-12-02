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

// ponytail: a curated allowlist of common built-in functions; add a name when
// a legitimate edit needs it. Named LAMBDAs, add-in functions and functions
// that reach outside Excel (WEBSERVICE, HYPERLINK, INDIRECT, ...) stay out.
const SAME_SHEET_FUNCTIONS = new Set(
  `
  ABS AGGREGATE AND AVERAGE AVERAGEA AVERAGEIF AVERAGEIFS CEILING
  CEILING.MATH CHAR CHOOSE CLEAN CODE COLUMN COLUMNS CONCAT CONCATENATE COUNT
  COUNTA COUNTBLANK COUNTIF COUNTIFS DATE DATEDIF DATEVALUE DAY DAYS DOLLAR
  EDATE EOMONTH EVEN EXACT EXP FALSE FILTER FIND FIXED FLOOR FLOOR.MATH FV
  HLOOKUP HOUR IF IFERROR IFNA IFS INDEX INT IPMT IRR ISBLANK ISERROR ISEVEN
  ISLOGICAL ISNA ISNUMBER ISODD ISOWEEKNUM ISTEXT LARGE LEFT LEN LN LOG LOG10
  LOOKUP LOWER MATCH MAX MAXA MAXIFS MEDIAN MID MIN MINA MINIFS MINUTE MOD
  MODE MODE.SNGL MONTH MROUND N NA NETWORKDAYS NETWORKDAYS.INTL NOT NOW NPER
  NPV NUMBERVALUE ODD OR PERCENTILE PERCENTILE.INC PI PMT POWER PPMT PRODUCT
  PROPER PV QUARTILE QUARTILE.INC QUOTIENT RAND RANDBETWEEN RANK RANK.EQ RATE
  REPLACE REPT RIGHT ROUND ROUNDDOWN ROUNDUP ROW ROWS SEARCH SECOND SEQUENCE
  SIGN SMALL SORT SORTBY SQRT STDEV STDEV.P STDEV.S SUBSTITUTE SUBTOTAL SUM
  SUMIF SUMIFS SUMPRODUCT SWITCH TEXT TEXTAFTER TEXTBEFORE TEXTJOIN TEXTSPLIT
  TIME TIMEVALUE TODAY TRANSPOSE TRIM TRUE TRUNC UNICHAR UNICODE UNIQUE UPPER
  VALUE VAR VAR.P VAR.S VLOOKUP WEEKDAY WEEKNUM WORKDAY WORKDAY.INTL XLOOKUP
  XMATCH XOR YEAR YEARFRAC
`.split(/\s+/),
);
// ASCII formula syntax without sheet, table, workbook, DDE or path characters
// (`! ' [ ] | \`) and without names Excel allows outside ASCII.
const SAME_SHEET_SYNTAX = /^[\w.$:,;()+\-*/^&=<>%#@{}\s]*$/;
const CELL_REFERENCE = /\$?\b([A-Z]{1,3})\$?(\d+)\b/gi;
const COLUMN_RANGE = /\$?\b([A-Z]{1,3}):\$?([A-Z]{1,3})\b/gi;
// Number literals, so the exponent `E` in `1E6` or `1.5E-3` is not a name.
// Run after cell references are blanked; `$A$1` would otherwise lose its row.
const NUMBER = /(?:\b\d+\.?\d*|\.\d+)(?:E[+-]?\d+)?/gi;
const IDENTIFIER = /[A-Z_][\w.]*/gi;
// Only Excel's own namespaces for newer built-ins; `_xludf.` (user-defined)
// and other prefixes stay part of the name and fail the allowlist.
const BUILT_IN_PREFIX = /^_XLFN\.(?:_XLWS\.)?/;
const MAX_COLUMN = 16_384;
const MAX_ROW = 1_048_576;

function columnNumber(letters: string): number {
  return [...letters.toUpperCase()].reduce(
    (total, letter) => total * 26 + letter.charCodeAt(0) - 64,
    0,
  );
}

const isColumn = (letters: string) => columnNumber(letters) <= MAX_COLUMN;

/** The formula with string literals blanked; null when one is left open. */
function withoutStrings(formula: string): string | null {
  let code = '';
  let inString = false;
  let index = 0;
  while (index < formula.length) {
    const char = formula[index];
    if (char === '"' && inString && formula[index + 1] === '"') {
      index += 1;
    } else if (char === '"') {
      inString = !inString;
      code += ' ';
    } else if (!inString) {
      code += char;
    }
    index += 1;
  }
  return inString ? null : code;
}

/** Blanks references inside the grid; beyond it, a token may be a name. */
function withoutReferences(code: string): string {
  return code
    .replace(COLUMN_RANGE, (range, first: string, last: string) =>
      isColumn(first) && isColumn(last) ? ' ' : range,
    )
    .replace(CELL_REFERENCE, (reference, column: string, row: string) =>
      isColumn(column) && Number(row) >= 1 && Number(row) <= MAX_ROW
        ? ' '
        : reference,
    );
}

function isAllowedName(code: string, match: RegExpExecArray): boolean {
  const name = match[0].toUpperCase().replace(BUILT_IN_PREFIX, '');
  if (name === 'TRUE' || name === 'FALSE') return true;
  const isCall = code[match.index + match[0].length] === '(';
  return isCall && SAME_SHEET_FUNCTIONS.has(name);
}

/**
 * Whether a formula only uses cells of its own worksheet and common built-in
 * functions. Everything else is refused rather than parsed: other sheets,
 * tables, defined names (also LAMBDA, LET and non-ASCII names), other
 * workbooks, DDE links and paths, and any function outside the allowlist.
 */
export function isSameSheetFormula(formula: string): boolean {
  const code = withoutStrings(formula.slice(1));
  if (!formula.startsWith('=') || code === null) return false;
  if (!SAME_SHEET_SYNTAX.test(code)) return false;
  const names = withoutReferences(code).replace(NUMBER, ' ');
  return [...names.matchAll(IDENTIFIER)].every((match) =>
    isAllowedName(names, match),
  );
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
