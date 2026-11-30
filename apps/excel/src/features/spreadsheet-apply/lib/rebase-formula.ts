const CELL_REFERENCE = /^(\$?)([A-Za-z]{1,3})(\$?)([1-9]\d*)/;
const COLUMN_RANGE = /^(\$?)([A-Za-z]{1,3}):(\$?)([A-Za-z]{1,3})/;
const ROW_RANGE = /^(\$?)([1-9]\d*):(\$?)([1-9]\d*)/;
const LOCAL_SHEET_NAME = "SHEET1";
const MAX_EXCEL_COLUMN = 16_384;
const MAX_EXCEL_ROW = 1_048_576;

function columnNumber(name: string): number {
  return [...name.toUpperCase()].reduce(
    (value, character) => value * 26 + character.charCodeAt(0) - 64,
    0,
  );
}

function columnName(index: number): string {
  let value = index;
  let result = "";
  while (value > 0) {
    value -= 1;
    result = String.fromCharCode(65 + (value % 26)) + result;
    value = Math.floor(value / 26);
  }
  return result;
}

function quotedSpan(formula: string, start: number): number {
  const quote = formula[start];
  if (quote !== '"' && quote !== "'") return 0;
  let index = start + 1;
  while (index < formula.length) {
    if (formula[index] !== quote) {
      index += 1;
    } else if (formula[index + 1] === quote) {
      index += 2;
    } else {
      return index - start + 1;
    }
  }
  return formula.length - start;
}

function bracketedSpan(formula: string, start: number): number {
  if (formula[start] !== "[") return 0;
  const end = formula.indexOf("]", start + 1);
  return end === -1 ? formula.length - start : end - start + 1;
}

function localSheetQualifierLength(formula: string, start: number): number {
  const previous = formula[start - 1];
  if (isIdentifierCharacter(previous) || previous === "]" || previous === ":")
    return 0;
  if (formula[start] !== "'") {
    const qualifier = formula.slice(start, start + LOCAL_SHEET_NAME.length + 1);
    return qualifier.toUpperCase() === `${LOCAL_SHEET_NAME}!`
      ? qualifier.length
      : 0;
  }
  const span = quotedSpan(formula, start);
  if (formula[start + span] !== "!") return 0;
  const sheetName = formula
    .slice(start + 1, start + span - 1)
    .replaceAll("''", "'");
  return sheetName.toUpperCase() === LOCAL_SHEET_NAME ? span + 1 : 0;
}

function isIdentifierCharacter(character: string | undefined): boolean {
  return character !== undefined && /[A-Za-z0-9_.]/.test(character);
}

function hasReferenceBoundary(
  formula: string,
  index: number,
  length: number,
): boolean {
  if (isIdentifierCharacter(formula[index - 1])) return false;
  const after = formula.charAt(index + length);
  return (
    !isIdentifierCharacter(after) &&
    !(after.length > 0 && "([!".includes(after))
  );
}

function rebasedRangeAt(
  formula: string,
  index: number,
  rowOffset: number,
  columnOffset: number,
): { readonly value: string; readonly length: number } | undefined {
  const columnMatch = COLUMN_RANGE.exec(formula.slice(index));
  if (
    columnMatch &&
    hasReferenceBoundary(formula, index, columnMatch[0].length)
  ) {
    const first = columnNumber(columnMatch[2]) + columnOffset;
    const last = columnNumber(columnMatch[4]) + columnOffset;
    const value =
      first > MAX_EXCEL_COLUMN || last > MAX_EXCEL_COLUMN
        ? "#REF!"
        : `${columnMatch[1]}${columnName(first)}:${columnMatch[3]}${columnName(last)}`;
    return { value, length: columnMatch[0].length };
  }
  const rowMatch = ROW_RANGE.exec(formula.slice(index));
  if (!rowMatch || !hasReferenceBoundary(formula, index, rowMatch[0].length)) {
    return undefined;
  }
  const first = Number(rowMatch[2]) + rowOffset;
  const last = Number(rowMatch[4]) + rowOffset;
  const value =
    first > MAX_EXCEL_ROW || last > MAX_EXCEL_ROW
      ? "#REF!"
      : `${rowMatch[1]}${first}:${rowMatch[3]}${last}`;
  return { value, length: rowMatch[0].length };
}

function rebasedReferenceAt(
  formula: string,
  index: number,
  rowOffset: number,
  columnOffset: number,
): { readonly value: string; readonly length: number } | undefined {
  const match = CELL_REFERENCE.exec(formula.slice(index));
  if (!match || !hasReferenceBoundary(formula, index, match[0].length)) {
    return undefined;
  }
  const column = columnNumber(match[2]);
  const row = Number(match[4]);
  if (column > MAX_EXCEL_COLUMN || row > MAX_EXCEL_ROW) return undefined;
  const rebasedColumn = column + columnOffset;
  const rebasedRow = row + rowOffset;
  const value =
    rebasedColumn > MAX_EXCEL_COLUMN || rebasedRow > MAX_EXCEL_ROW
      ? "#REF!"
      : `${match[1]}${columnName(rebasedColumn)}${match[3]}${rebasedRow}`;
  return { value, length: match[0].length };
}

function qualifiedReferenceSpan(formula: string, index: number): number {
  if (formula[index] !== "!") return 0;
  const start = index + 1;
  const range = rebasedRangeAt(formula, start, 0, 0);
  if (range) return 1 + range.length;
  const first = rebasedReferenceAt(formula, start, 0, 0);
  if (!first) return 1;
  const end = start + first.length;
  const last =
    formula[end] === ":"
      ? rebasedReferenceAt(formula, end + 1, 0, 0)
      : undefined;
  return 1 + first.length + (last ? 1 + last.length : 0);
}

function translatedSpan(
  formula: string,
  index: number,
  rowOffset: number,
  columnOffset: number,
): { readonly value: string; readonly length: number } {
  const qualifierLength = localSheetQualifierLength(formula, index);
  if (qualifierLength > 0) return { value: "", length: qualifierLength };
  const verbatimLength =
    quotedSpan(formula, index) ||
    bracketedSpan(formula, index) ||
    qualifiedReferenceSpan(formula, index);
  if (verbatimLength) {
    return {
      value: formula.slice(index, index + verbatimLength),
      length: verbatimLength,
    };
  }
  const reference =
    rebasedRangeAt(formula, index, rowOffset, columnOffset) ??
    rebasedReferenceAt(formula, index, rowOffset, columnOffset);
  return reference ?? { value: formula.charAt(index), length: 1 };
}

export function rebaseFormula(
  formula: string,
  rowOffset: number,
  columnOffset: number,
): string {
  if (!formula.startsWith("=")) return formula;
  let result = "";
  let index = 0;
  while (index < formula.length) {
    const translated = translatedSpan(formula, index, rowOffset, columnOffset);
    result += translated.value;
    index += translated.length;
  }
  return result;
}
