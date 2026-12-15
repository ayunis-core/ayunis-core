import {
  isFormulaCell,
  isSameSheetFormula,
  type SpreadsheetCell,
} from '@ayunis/spreadsheet-format';

/**
 * Excel stores formulas in its English syntax; a German-locale formula like
 * =RUNDEN(A2;2) cannot be evaluated by the export and ends up as text. `;` is
 * only valid in string literals and as row separator in array constants like
 * {1,2;3,4}.
 */
function usesSemicolonArgumentSeparator(formula: string): boolean {
  let inString = false;
  let inArray = false;
  for (const char of formula) {
    if (char === '"') inString = !inString;
    else if (inString) continue;
    else if (char === '{') inArray = true;
    else if (char === '}') inArray = false;
    else if (char === ';' && !inArray) return true;
  }
  return false;
}

export function assertSameSheetFormulas(
  rows: readonly (readonly SpreadsheetCell[])[] | undefined,
): void {
  const formulas = rows?.flat().filter(isFormulaCell) ?? [];
  const outsideSheet = formulas.find((cell) => !isSameSheetFormula(cell));
  if (outsideSheet !== undefined) {
    throw new Error(
      `Invalid parameters: formula '${outsideSheet}' must use only cells of this worksheet and built-in functions with their English names (e.g. IFERROR, not WENNFEHLER); references to other sheets, tables, defined names or workbooks, and functions such as WEBSERVICE, HYPERLINK or INDIRECT, are refused`,
    );
  }
  const localized = formulas.find(usesSemicolonArgumentSeparator);
  if (localized !== undefined) {
    throw new Error(
      `Invalid parameters: formula '${localized}' uses ';' between arguments; write formulas in Excel's English syntax with commas between arguments, e.g. =ROUND(A2,2)`,
    );
  }
}
