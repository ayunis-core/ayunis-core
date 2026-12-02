import {
  isFormulaCell,
  isSameSheetFormula,
  type SpreadsheetCell,
} from '@ayunis/spreadsheet-format';

export function assertSameSheetFormulas(
  rows: readonly (readonly SpreadsheetCell[])[] | undefined,
): void {
  const formula = rows
    ?.flat()
    .find((cell) => isFormulaCell(cell) && !isSameSheetFormula(cell));
  if (formula === undefined) return;
  throw new Error(
    `Invalid parameters: formula '${String(formula)}' must use only cells of this worksheet and built-in functions; references to other sheets, tables, defined names or workbooks, and functions such as WEBSERVICE, HYPERLINK or INDIRECT, are refused`,
  );
}
