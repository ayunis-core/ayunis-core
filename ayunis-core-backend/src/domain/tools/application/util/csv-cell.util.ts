import type { SpreadsheetCell } from 'src/domain/artifacts/domain/value-objects/spreadsheet-content';

// At most 15 integer digits and no leading zeros, so IDs, IBAN fragments and
// zero-padded batch numbers stay text.
const PLAIN_NUMBER = /^-?(0|[1-9]\d{0,14})(\.\d+)?$/;
// German amounts ("72,25", "1.234,56"); one or two decimals so "1,234" stays
// ambiguous text, and dots only as well-formed thousands groups.
const DECIMAL_COMMA_NUMBER =
  /^-?(0|[1-9]\d{0,14}|[1-9]\d{0,2}(\.\d{3})+),\d{1,2}$/;
// Every decimal with at most 15 significant digits round-trips through a
// double exactly; longer values would be silently rounded.
const MAX_EXACT_SIGNIFICANT_DIGITS = 15;

function isExactNumber(numeric: string): boolean {
  if (!PLAIN_NUMBER.test(numeric)) return false;
  const digits = numeric.replace(/[-.]/g, '').replace(/^0+/, '');
  let end = digits.length;
  while (end > 0 && digits[end - 1] === '0') end--;
  return end <= MAX_EXACT_SIGNIFICANT_DIGITS;
}

/**
 * Types a CSV data source cell when its rows are copied into an artifact:
 * empty cells become null and plain numbers become numbers; everything else
 * stays text.
 */
export function toSpreadsheetCell(value: string): SpreadsheetCell {
  const numeric = DECIMAL_COMMA_NUMBER.test(value)
    ? value.replaceAll('.', '').replace(',', '.')
    : value;
  let cell: SpreadsheetCell = value;
  if (value === '') cell = null;
  else if (isExactNumber(numeric)) cell = Number(numeric);
  return cell;
}
