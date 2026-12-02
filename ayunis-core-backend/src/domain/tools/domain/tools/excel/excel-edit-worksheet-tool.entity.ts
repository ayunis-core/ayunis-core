import { isFormulaCell, isSameSheetFormula } from '@ayunis/spreadsheet-format';
import type { FromSchema, JSONSchema } from 'json-schema-to-ts';
import { validateToolParams } from 'src/common/validators/tool-params.validator';
import { Tool } from 'src/domain/tools/domain/tool.entity';
import { ToolType } from 'src/domain/tools/domain/value-objects/tool-type.enum';

// Same cell budget as excel__read_range, so an edit never exceeds what the
// model could have read and the user can review it in one confirmation.
const MAX_EDIT_CELLS = 500;
const MAX_EDIT_COLUMNS = 100;
const MAX_COLUMN_WIDTH_POINTS = 1000;
const WORKSHEET_NAME = /^[^'[\]:*?/\\][^[\]:*?/\\]*$/;
const PII_TOKEN = /\{\{pii:[^}]*\}\}/g;
const CELL = '\\$?([A-Za-z]{1,3})\\$?([1-9][0-9]*)';
const A1_RANGE = new RegExp(`^${CELL}(?::${CELL})?$`);
const COLUMN = '\\$?([A-Za-z]{1,3})';
const COLUMN_SPAN = new RegExp(`^${COLUMN}(?::${COLUMN})?$`);

const cellValue = {
  anyOf: [
    { type: 'string' as const },
    { type: 'number' as const },
    { type: 'boolean' as const },
    { type: 'null' as const },
  ],
} as const;

const excelEditWorksheetToolParameters = {
  type: 'object' as const,
  properties: {
    worksheetName: {
      type: 'string' as const,
      minLength: 1,
      description:
        'Exact name of the existing worksheet to edit, as returned by excel__read_range.',
    },
    cells: {
      type: 'object' as const,
      properties: {
        address: {
          type: 'string' as const,
          pattern: A1_RANGE.source,
          description:
            'A1 range on that worksheet, such as B5 or A1:D3, without the worksheet name.',
        },
        values: {
          type: 'array' as const,
          minItems: 1,
          items: { type: 'array' as const, minItems: 1, items: cellValue },
          description:
            'New cell contents row by row, exactly matching the address dimensions. Numbers as JSON numbers, true or false for logical values, strings for text (kept as typed, so "00123" stays text), null to clear a cell. A string starting with "=" is an Excel formula in worksheet coordinates.',
        },
      },
      required: ['address', 'values'] as const,
      additionalProperties: false,
    },
    columnWidths: {
      type: 'array' as const,
      minItems: 1,
      maxItems: 20,
      items: {
        type: 'object' as const,
        properties: {
          columns: {
            type: 'string' as const,
            pattern: COLUMN_SPAN.source,
            description: 'One column such as B or a span such as A:D.',
          },
          width: {
            type: 'number' as const,
            exclusiveMinimum: 0,
            maximum: MAX_COLUMN_WIDTH_POINTS,
            description:
              "Column width in points. Excel's standard width is about 48 points (8.43 characters).",
          },
          // No `const: true`: strict providers must be able to send false or
          // null for a fixed width.
          autofit: {
            type: 'boolean' as const,
            description:
              'true to fit the columns to their contents. Omit or set false when giving width.',
          },
        },
        required: ['columns'] as const,
        additionalProperties: false,
      },
      description:
        'Column width changes. Give each entry either width or autofit: true.',
    },
    // Checked in validateNewName, which allows anonymization tokens.
    newName: {
      type: 'string' as const,
      minLength: 1,
      description:
        'New worksheet name. Up to 31 characters, without : \\ / ? * [ ] and not starting or ending with an apostrophe. Applied after the other changes.',
    },
  },
  required: ['worksheetName'] as const,
  additionalProperties: false,
} as const satisfies JSONSchema;

export type ExcelEditWorksheetToolParameters = FromSchema<
  typeof excelEditWorksheetToolParameters
>;

function columnNumber(letters: string): number {
  return [...letters.toUpperCase()].reduce(
    (total, letter) => total * 26 + letter.charCodeAt(0) - 64,
    0,
  );
}

function span(first: number, last: number | undefined): number {
  return Math.abs((last ?? first) - first) + 1;
}

function invalid(message: string): never {
  throw new Error(`Invalid parameters: ${message}`);
}

function validateCells(
  cells: NonNullable<ExcelEditWorksheetToolParameters['cells']>,
): void {
  const [, firstColumn, firstRow, lastColumn, lastRow] =
    A1_RANGE.exec(cells.address) ?? [];
  const rows = span(Number(firstRow), lastRow ? Number(lastRow) : undefined);
  const columns = span(
    columnNumber(firstColumn),
    lastColumn ? columnNumber(lastColumn) : undefined,
  );
  if (rows * columns > MAX_EDIT_CELLS) {
    invalid(
      `'cells.address' covers ${rows * columns} cells; edit at most ${MAX_EDIT_CELLS} cells per call`,
    );
  }
  if (
    cells.values.length !== rows ||
    cells.values.some((row) => row.length !== columns)
  ) {
    invalid(
      `'cells.values' must have ${rows} rows of ${columns} values to match '${cells.address}'`,
    );
  }
}

function validateFormulas(
  values: NonNullable<ExcelEditWorksheetToolParameters['cells']>['values'],
): void {
  for (const cell of values.flat()) {
    if (!isFormulaCell(cell)) continue;
    if (!isSameSheetFormula(cell)) {
      invalid(
        `formula '${cell}' must use only cells of this worksheet and built-in functions; references to other sheets, tables, defined names or workbooks, and functions such as WEBSERVICE, HYPERLINK or INDIRECT, are refused`,
      );
    }
    if (cell.includes('{{pii:')) {
      invalid(
        `formula '${cell}' contains an anonymized value; formulas must refer to cells instead`,
      );
    }
  }
}

function validateColumnWidths(
  columnWidths: NonNullable<ExcelEditWorksheetToolParameters['columnWidths']>,
): void {
  let total = 0;
  for (const entry of columnWidths) {
    if ((entry.width === undefined) === (entry.autofit !== true)) {
      invalid(
        `column width for '${entry.columns}' needs exactly one of 'width' or 'autofit: true'`,
      );
    }
    const [, first, last] = COLUMN_SPAN.exec(entry.columns) ?? [];
    total += span(columnNumber(first), last ? columnNumber(last) : undefined);
  }
  if (total > MAX_EDIT_COLUMNS) {
    invalid(`change the width of at most ${MAX_EDIT_COLUMNS} columns per call`);
  }
}

// The pane checks the full name again once tokens are resolved; here a token
// stands for one character and the length is unknown.
function validateNewName(newName: string): void {
  const masked = newName.replace(PII_TOKEN, 'x');
  const lengthKnown = masked === newName;
  if (
    !WORKSHEET_NAME.test(masked) ||
    (lengthKnown && newName.length > 31) ||
    masked.endsWith("'") ||
    masked.trim().toLowerCase() === 'history'
  ) {
    invalid(`'newName' is not a valid Excel worksheet name`);
  }
}

export class ExcelEditWorksheetTool extends Tool {
  constructor() {
    super({
      name: ToolType.EXCEL_EDIT_WORKSHEET,
      description:
        'Propose an edit to one existing worksheet in the open Excel workbook: write values or formulas into one A1 range, change column widths, and/or rename the worksheet. Nothing changes until the user reviews the proposed edit in the pane and applies it. Read the target with excel__read_range first.',
      parameters: excelEditWorksheetToolParameters,
      type: ToolType.EXCEL_EDIT_WORKSHEET,
    });
  }

  validateParams(
    params: Record<string, unknown>,
  ): ExcelEditWorksheetToolParameters {
    const validated = validateToolParams<ExcelEditWorksheetToolParameters>(
      this.parameters,
      params,
    );
    const { cells, columnWidths, newName } = validated;
    if (!cells && !columnWidths && newName === undefined) {
      invalid("give at least one of 'cells', 'columnWidths' or 'newName'");
    }
    if (cells) {
      validateCells(cells);
      validateFormulas(cells.values);
    }
    if (columnWidths) validateColumnWidths(columnWidths);
    if (newName !== undefined) validateNewName(newName);
    return validated;
  }

  get returnsPii(): boolean {
    return false;
  }
}
