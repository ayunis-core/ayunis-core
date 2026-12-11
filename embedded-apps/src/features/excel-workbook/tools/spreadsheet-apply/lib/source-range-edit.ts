import {
  isFormulaCell,
  type SpreadsheetCell,
} from '@ayunis/spreadsheet-format';
import type { SourceColumnChanges } from '@/features/excel-workbook/tools/spreadsheet-apply/model/apply-pipeline';
import type { ExcelSpreadsheetProposal } from '@/features/excel-workbook/tools/spreadsheet-proposal/model/spreadsheet-proposal';
import type { WorkbookSourceSnapshot } from '@/features/excel-workbook/shared/model/workbook-source-snapshot';

const MAX_WORKSHEET_ROWS = 1_048_576;
const MAX_WORKSHEET_COLUMNS = 16_384;

interface Bounds {
  readonly rowCount: number;
  readonly columnCount: number;
}

type ShapeError = {
  readonly ok: false;
  readonly code: 'source_unavailable' | 'transform_shape_invalid';
};

type FormulaArea = Pick<
  Excel.Range,
  'rowIndex' | 'columnIndex' | 'rowCount' | 'columnCount'
>;

interface CellEdit {
  readonly write: SpreadsheetCell;
  readonly restore: SpreadsheetCell;
}

export type SourceTransformPlan =
  | (Bounds & {
      readonly ok: true;
      readonly changes: readonly SourceColumnChanges[];
      readonly edits: CellEdit[][];
    })
  | ShapeError
  | {
      readonly ok: false;
      readonly code: 'transform_no_changes' | 'target_unsafe';
    };

export function sourceTransformBounds(
  proposal: ExcelSpreadsheetProposal,
  snapshot: WorkbookSourceSnapshot,
): (Bounds & { readonly ok: true }) | ShapeError {
  const rowCount = proposal.content.rows.length + 1;
  const columnCount = proposal.content.columns.length;
  if (
    rowCount !== snapshot.rowCount ||
    columnCount < snapshot.columnCount ||
    snapshot.rowIndex + rowCount > MAX_WORKSHEET_ROWS ||
    snapshot.columnIndex + columnCount > MAX_WORKSHEET_COLUMNS
  )
    return { ok: false, code: 'transform_shape_invalid' };
  const hasShape = (grid: WorkbookSourceSnapshot['values']) =>
    grid.length === snapshot.rowCount &&
    grid.every((row) => row.length === snapshot.columnCount);
  if (!hasShape(snapshot.values) || !hasShape(snapshot.formulas)) {
    return { ok: false, code: 'source_unavailable' };
  }
  return { ok: true, rowCount, columnCount };
}

function formulaIndexes(
  snapshot: WorkbookSourceSnapshot,
  areas: readonly FormulaArea[],
) {
  const indexes = new Set<number>();
  for (const area of areas) {
    const rowOffset = area.rowIndex - snapshot.rowIndex;
    const columnOffset = area.columnIndex - snapshot.columnIndex;
    for (let row = rowOffset; row < rowOffset + area.rowCount; row += 1) {
      for (
        let col = columnOffset;
        col < columnOffset + area.columnCount;
        col += 1
      ) {
        indexes.add(row * snapshot.columnCount + col);
      }
    }
  }
  return indexes;
}

function isWorkbookScalar(
  value: unknown,
): value is SpreadsheetCell | undefined {
  return (
    value === null ||
    value === undefined ||
    ['string', 'number', 'boolean'].includes(typeof value)
  );
}

// Office interprets null as "leave unchanged" and parses unquoted strings as input.
// eslint-disable-next-line sonarjs/function-return-type
function encode(
  value: SpreadsheetCell | undefined,
  formula: boolean,
): Exclude<SpreadsheetCell, null> {
  if (typeof value === 'string' && value !== '' && !formula) return `'${value}`;
  return value ?? '';
}

function sourceCellEdit(
  input: Readonly<{
    current: unknown;
    proposed: SpreadsheetCell;
    currentFormula: boolean;
    proposedFormula: boolean;
    expansion: boolean;
  }>,
): CellEdit {
  const { current, proposed, currentFormula, proposedFormula, expansion } =
    input;
  if (!expansion && (current ?? '') === (proposed ?? '')) {
    return { write: null, restore: null };
  }
  if (!isWorkbookScalar(current))
    throw new TypeError('Unsupported original Excel cell');
  return {
    write: encode(proposed, proposedFormula),
    restore: encode(current, currentFormula),
  };
}

function planEdits(
  proposal: ExcelSpreadsheetProposal,
  snapshot: WorkbookSourceSnapshot,
  indexes: ReadonlySet<number>,
): CellEdit[][] {
  const { columns, rows } = proposal.content;
  return [columns, ...rows].map((cells, row) =>
    cells.map((proposed, col) => {
      const currentFormula =
        indexes.has(row * snapshot.columnCount + col) &&
        col < snapshot.columnCount;
      return sourceCellEdit({
        current: currentFormula
          ? snapshot.formulas[row][col]
          : snapshot.values[row][col],
        proposed,
        currentFormula,
        proposedFormula: row > 0 && isFormulaCell(proposed),
        expansion: col >= snapshot.columnCount,
      });
    }),
  );
}

function changedCellsByColumn(
  edits: CellEdit[][],
  columnCount: number,
): SourceColumnChanges[] {
  const changes: SourceColumnChanges[] = [];
  for (let columnIndex = 0; columnIndex < columnCount; columnIndex += 1) {
    const rowOffsets = edits.flatMap((row, offset) =>
      row[columnIndex].write === null ? [] : [offset],
    );
    if (rowOffsets.length) changes.push({ columnIndex, rowOffsets });
  }
  return changes;
}

export function planSourceTransformation(
  proposal: ExcelSpreadsheetProposal,
  snapshot: WorkbookSourceSnapshot,
  areas: readonly FormulaArea[] = [],
): SourceTransformPlan {
  const bounds = sourceTransformBounds(proposal, snapshot);
  if (!bounds.ok) return bounds;
  try {
    const edits = planEdits(
      proposal,
      snapshot,
      formulaIndexes(snapshot, areas),
    );
    const changes = changedCellsByColumn(edits, bounds.columnCount);
    return changes.length
      ? { ...bounds, changes, edits }
      : { ok: false, code: 'transform_no_changes' };
  } catch {
    return { ok: false, code: 'target_unsafe' };
  }
}
