import type { SpreadsheetCell } from '@ayunis/spreadsheet-format';
import { columnLetter } from '@/features/excel-workbook/tools/spreadsheet-apply/lib/column-letter';
import type { WorksheetEdit } from '@/features/excel-workbook/tools/worksheet-edit/model/worksheet-edit';

export type WritableCell = Exclude<SpreadsheetCell, null>;

export interface CellChange {
  readonly address: string;
  readonly before: string;
  readonly after: SpreadsheetCell;
}

/** Cells of `range`, as `row:column` offsets, that Excel reports as formulas. */
export type FormulaCells = ReadonlySet<string>;

export function formulaCellsIn(
  range: Excel.Range,
  formulas: Excel.RangeAreas,
): FormulaCells {
  const cells = new Set<string>();
  if (formulas.isNullObject) return cells;
  for (const area of formulas.areas.items) {
    for (let row = 0; row < area.rowCount; row += 1) {
      for (let column = 0; column < area.columnCount; column += 1) {
        cells.add(
          `${area.rowIndex - range.rowIndex + row}:${area.columnIndex - range.columnIndex + column}`,
        );
      }
    }
  }
  return cells;
}

// Membership comes from Excel, not from comparing formula and value: `=B1`
// can evaluate to the text "=B1" and must still be restored as a formula.
function formulaAt(
  range: Excel.Range,
  formulaCells: FormulaCells,
  row: number,
  column: number,
): string | undefined {
  const formula: unknown = range.formulas[row]?.[column];
  return formulaCells.has(`${row}:${column}`) && typeof formula === 'string'
    ? formula
    : undefined;
}

// Office parses unquoted strings as input; the apostrophe keeps text as typed.
// eslint-disable-next-line sonarjs/function-return-type
function encodeLiteral(cell: unknown): WritableCell {
  if (cell === null || cell === undefined || cell === '') return '';
  if (typeof cell === 'string') return `'${cell}`;
  if (typeof cell === 'number' || typeof cell === 'boolean') return cell;
  // A rich value could not be restored after a failed write.
  throw new TypeError('Unsupported original Excel cell');
}

function encode(cell: SpreadsheetCell): WritableCell {
  return typeof cell === 'string' && cell.startsWith('=')
    ? cell
    : encodeLiteral(cell);
}

function restoreCell(
  range: Excel.Range,
  formulaCells: FormulaCells,
  row: number,
  column: number,
) {
  return (
    formulaAt(range, formulaCells, row, column) ??
    encodeLiteral(range.values[row]?.[column])
  );
}

function cellAddress(range: Excel.Range, row: number, column: number): string {
  return `${columnLetter(range.columnIndex + column)}${range.rowIndex + row + 1}`;
}

export function planCells(
  range: Excel.Range,
  cells: NonNullable<WorksheetEdit['cells']>,
  formulaCells: FormulaCells,
) {
  const changes: CellChange[] = [];
  const writes = cells.values.map((row, rowIndex) =>
    row.map((proposed, column) => {
      const formula = formulaAt(range, formulaCells, rowIndex, column);
      const current: unknown = formula ?? range.values[rowIndex]?.[column];
      if ((current ?? '') === (proposed ?? '')) return null;
      changes.push({
        address: cellAddress(range, rowIndex, column),
        before: formula ?? String(range.text[rowIndex]?.[column] ?? ''),
        after: proposed,
      });
      return encode(proposed);
    }),
  );
  const restores = writes.map((row, rowIndex) =>
    row.map((write, column) =>
      write === null
        ? null
        : restoreCell(range, formulaCells, rowIndex, column),
    ),
  );
  return { changes, writes, restores };
}
