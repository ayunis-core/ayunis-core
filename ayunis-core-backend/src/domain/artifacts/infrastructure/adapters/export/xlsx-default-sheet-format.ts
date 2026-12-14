import type * as ExcelJS from 'exceljs';
import type { EvaluatedCell } from 'src/domain/artifacts/application/util/evaluate-spreadsheet.util';

/** Column widths are in Excel's unit, the width of the digit 0. */
const MAX_COLUMN_WIDTH = 60;
const CELL_PADDING = 2;

const TOP_ALIGNMENT: Partial<ExcelJS.Alignment> = { vertical: 'top' };
const WRAPPED_TOP_ALIGNMENT: Partial<ExcelJS.Alignment> = {
  vertical: 'top',
  wrapText: true,
};

function displayText(value: EvaluatedCell): string {
  if (typeof value === 'boolean') {
    return value ? 'TRUE' : 'FALSE';
  }
  return value === null ? '' : String(value);
}

function longestLineLength(text: string): number {
  return text
    .split('\n')
    .reduce((longest, line) => Math.max(longest, [...line].length), 0);
}

function formatColumn(
  sheet: ExcelJS.Worksheet,
  shownRows: EvaluatedCell[][],
  columnIndex: number,
): void {
  const column = sheet.getColumn(columnIndex + 1);
  column.alignment = TOP_ALIGNMENT;

  let contentWidth = CELL_PADDING;
  shownRows.forEach((row, rowIndex) => {
    const text = displayText(row[columnIndex] ?? null);
    const width = longestLineLength(text) + CELL_PADDING;
    contentWidth = Math.max(contentWidth, width);
    if (width > MAX_COLUMN_WIDTH || text.includes('\n')) {
      sheet.getCell(rowIndex + 1, columnIndex + 1).alignment =
        WRAPPED_TOP_ALIGNMENT;
    }
  });
  column.width = Math.min(contentWidth, MAX_COLUMN_WIDTH);
}

/**
 * Spreadsheet content carries no per-cell styling, so every exported sheet
 * gets the same default layout. `shownRows` holds what the editor displays,
 * header row first: the file omits cached results for some formulas (errors),
 * so the sheet's own values can't be measured. Row heights are deliberately
 * left unset: Excel and LibreOffice only grow rows for wrapped text when the
 * file has no explicit height.
 */
export function applyDefaultSheetFormat(
  sheet: ExcelJS.Worksheet,
  shownRows: EvaluatedCell[][],
): void {
  for (let index = 0; index < sheet.columnCount; index++) {
    formatColumn(sheet, shownRows, index);
  }
  sheet.views = [{ state: 'frozen', ySplit: 1 }];
}
