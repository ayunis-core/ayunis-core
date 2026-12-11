import { loadTargetTables } from '@/features/excel-workbook/tools/spreadsheet-apply/lib/load-target-tables';

// Merged-area inspection needs ExcelApi 1.13, as for the other Excel writers.
export const SAFE_CELL_WRITE_API_VERSION = '1.13';

export interface CellBounds {
  readonly rowIndex: number;
  readonly columnIndex: number;
  readonly rowCount: number;
  readonly columnCount: number;
}

export interface CellTargetSafety {
  readonly merged: Excel.RangeAreas;
  readonly tables: ReturnType<typeof loadTargetTables>;
  tableBounds: Excel.Range[];
}

export type CellTargetRefusal = 'target_spill' | 'target_unsafe';

function columnNumber(letters: string): number {
  return [...letters.toUpperCase()].reduce(
    (total, letter) => total * 26 + letter.charCodeAt(0) - 64,
    0,
  );
}

/** Bounds of a validated A1 address, so table checks load with the cells. */
export function a1Bounds(address: string): CellBounds {
  const [first, last = first] = address
    .replaceAll('$', '')
    .split(':')
    .map((cell) => {
      const [, letters, row] = /^([A-Za-z]+)(\d+)$/.exec(cell) ?? [];
      return { column: columnNumber(letters) - 1, row: Number(row) - 1 };
    });
  return {
    rowIndex: Math.min(first.row, last.row),
    columnIndex: Math.min(first.column, last.column),
    rowCount: Math.abs(last.row - first.row) + 1,
    columnCount: Math.abs(last.column - first.column) + 1,
  };
}

export function loadCellTargetSafety(
  worksheet: Excel.Worksheet,
  range: Excel.Range,
  bounds: CellBounds,
): CellTargetSafety {
  range.load('hasSpill');
  const merged = range.getMergedAreasOrNullObject();
  merged.load('isNullObject');
  return {
    merged,
    tables: loadTargetTables(worksheet, range, bounds),
    tableBounds: [],
  };
}

/** Queued after the overlapping tables are known. */
export function loadTableBounds(safety: CellTargetSafety): void {
  safety.tableBounds = safety.tables.inside.items.map((table) => {
    const range = table.getRange();
    range.load('rowIndex,columnIndex,rowCount,columnCount');
    return range;
  });
}

function contains(outer: CellBounds, inner: CellBounds): boolean {
  return (
    outer.rowIndex <= inner.rowIndex &&
    outer.columnIndex <= inner.columnIndex &&
    inner.rowIndex + inner.rowCount <= outer.rowIndex + outer.rowCount &&
    inner.columnIndex + inner.columnCount <=
      outer.columnIndex + outer.columnCount
  );
}

function touchesOtherTable(safety: CellTargetSafety): boolean {
  const inside = new Set(safety.tables.inside.items.map(({ id }) => id));
  return safety.tables.adjacent.some((collection) =>
    collection.items.some(({ id }) => !inside.has(id)),
  );
}

/**
 * Excel can change cells outside the confirmed grid: a spill or merged area
 * spans them, a table auto-expands into a neighbouring write, and a formula
 * written into a table column fills the whole column.
 */
export function cellTargetRefusal(
  range: Excel.Range,
  safety: CellTargetSafety,
  writesFormula: boolean,
): CellTargetRefusal | null {
  // Office.js reports null when the range mixes spill and non-spill cells.
  if (range.hasSpill !== false) return 'target_spill';
  if (safety.merged.isNullObject === false || touchesOtherTable(safety)) {
    return 'target_unsafe';
  }
  if (safety.tableBounds.length === 0) return null;
  const [table, ...others] = safety.tableBounds;
  return writesFormula || others.length > 0 || !contains(table, range)
    ? 'target_unsafe'
    : null;
}
