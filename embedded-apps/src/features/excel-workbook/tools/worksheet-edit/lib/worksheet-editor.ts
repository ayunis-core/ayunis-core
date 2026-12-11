import { isFormulaCell, isSameSheetFormula } from '@ayunis/spreadsheet-format';
import type { ExcelWorkbookAdapter } from '@/features/excel-workbook/host/workbook-adapter';
import { columnLetter } from '@/features/excel-workbook/tools/spreadsheet-apply/lib/column-letter';
import { writeCellGrid } from '@/features/excel-workbook/tools/spreadsheet-apply/lib/write-proposal';
import {
  formulaCellsIn,
  planCells,
  type CellChange,
  type WritableCell,
} from '@/features/excel-workbook/tools/worksheet-edit/lib/cell-plan';
import {
  a1Bounds,
  cellTargetRefusal,
  loadCellTargetSafety,
  loadTableBounds,
  SAFE_CELL_WRITE_API_VERSION,
  type CellTargetSafety,
} from '@/features/excel-workbook/tools/worksheet-edit/lib/cell-target-safety';
import type { WorksheetDeletions } from '@/features/excel-workbook/tools/worksheet-edit/lib/worksheet-deletions';
import {
  columnIndexes,
  isValidWorksheetName,
  type ColumnWidthChange,
  type WorksheetEdit,
} from '@/features/excel-workbook/tools/worksheet-edit/model/worksheet-edit';

// Excel stores widths in whole pixels, so a width read back after a write can
// differ slightly from the requested points.
const WIDTH_TOLERANCE_POINTS = 1;
// Worksheet lookup by name or ID (1.4), column ranges by index and the
// deletion event (1.7). Cell writes need more, see SAFE_CELL_WRITE_API_VERSION.
const EDIT_API_VERSION = '1.7';

export type WorksheetEditErrorCode =
  | 'worksheet_missing'
  | 'worksheet_hidden'
  | 'worksheet_protected'
  | 'name_taken'
  | 'name_invalid'
  | 'shape_mismatch'
  | 'target_changed'
  | 'target_spill'
  | 'target_unsafe'
  | 'target_unsupported'
  | 'formula_unsupported'
  | 'no_changes'
  | 'write_failed'
  | 'cleanup_failed'
  | 'unavailable';

export type { CellChange };

export interface WorksheetEditPreview {
  readonly worksheetName: string;
  readonly cellChanges: readonly CellChange[];
  readonly columnWidths: readonly ColumnWidthChange[];
  readonly newName?: string;
}

export interface PreparedWorksheetEdit {
  readonly edit: WorksheetEdit;
  readonly preview: WorksheetEditPreview;
  /** Apply targets this worksheet, not whichever one has the name then. */
  readonly worksheetId: string;
  /** What Review read; Apply refuses when any of it changed. */
  readonly fingerprint: string;
}

export type WorksheetEditPrepareResult =
  | { readonly ok: true; readonly prepared: PreparedWorksheetEdit }
  | { readonly ok: false; readonly code: WorksheetEditErrorCode };

export type WorksheetEditApplyResult =
  | { readonly ok: true; readonly worksheetName: string }
  | { readonly ok: false; readonly code: WorksheetEditErrorCode };

export interface WorksheetEditor {
  prepare(edit: WorksheetEdit): Promise<WorksheetEditPrepareResult>;
  apply(prepared: PreparedWorksheetEdit): Promise<WorksheetEditApplyResult>;
}

interface LoadedWorksheet {
  readonly worksheet: Excel.Worksheet;
  readonly conflict?: Excel.Worksheet;
  range?: Excel.Range;
  formulas?: Excel.RangeAreas;
  safety?: CellTargetSafety;
  columns: { readonly index: number; readonly format: Excel.RangeFormat }[];
}

interface WorkbookState {
  readonly worksheet: Excel.Worksheet;
  readonly range?: Excel.Range;
  readonly formulas?: Excel.RangeAreas;
  readonly safety?: CellTargetSafety;
  readonly widths: ReadonlyMap<number, number>;
}

type SupportsApi = (version: string) => boolean;

interface EditPlan {
  readonly preview: WorksheetEditPreview;
  readonly writes?: (WritableCell | null)[][];
  readonly restores?: (WritableCell | null)[][];
}

class WorksheetEditError extends Error {
  constructor(readonly code: WorksheetEditErrorCode) {
    super(code);
  }
}

/** `key` is the worksheet's name at Review and its reviewed ID at Apply. */
function loadWorksheet(
  workbook: Excel.Workbook,
  edit: WorksheetEdit,
  key: string,
): LoadedWorksheet {
  const worksheet = workbook.worksheets.getItemOrNullObject(key);
  worksheet.load('id,name,visibility');
  const conflict =
    edit.newName === undefined
      ? undefined
      : workbook.worksheets.getItemOrNullObject(edit.newName);
  conflict?.load('name');
  return { worksheet, conflict, columns: [] };
}

/**
 * `getItemOrNullObject` also matches IDs, so at Review the worksheet found
 * must carry the requested name; a model-supplied ID must not reach another
 * worksheet than the card shows.
 */
function checkWorksheet(
  { worksheet, conflict }: LoadedWorksheet,
  requestedName?: string,
): void {
  if (
    worksheet.isNullObject ||
    (requestedName !== undefined &&
      worksheet.name.toLowerCase() !== requestedName.toLowerCase())
  ) {
    throw new WorksheetEditError('worksheet_missing');
  }
  if (String(worksheet.visibility) !== 'Visible') {
    throw new WorksheetEditError('worksheet_hidden');
  }
  if (conflict && !conflict.isNullObject && conflict.name !== worksheet.name) {
    throw new WorksheetEditError('name_taken');
  }
}

function loadContents(loaded: LoadedWorksheet, edit: WorksheetEdit): void {
  const { worksheet } = loaded;
  worksheet.protection.load('protected');
  if (edit.cells) {
    loaded.range = worksheet.getRange(edit.cells.address);
    loaded.range.load(
      'address,rowIndex,columnIndex,rowCount,columnCount,values,formulas,text',
    );
    loaded.formulas = loaded.range.getSpecialCellsOrNullObject('Formulas');
    loaded.safety = loadCellTargetSafety(
      worksheet,
      loaded.range,
      a1Bounds(edit.cells.address),
    );
  }
  const indexes = new Set(
    (edit.columnWidths ?? []).flatMap(({ columns }) => columnIndexes(columns)),
  );
  loaded.columns = [...indexes].map((index) => {
    const { format } = worksheet.getRangeByIndexes(0, index, 1, 1);
    format.load('columnWidth');
    return { index, format };
  });
}

function checkContents(
  { worksheet, range, formulas, safety, columns }: LoadedWorksheet,
  edit: WorksheetEdit,
): WorkbookState {
  if (worksheet.protection.protected) {
    throw new WorksheetEditError('worksheet_protected');
  }
  const values = edit.cells?.values;
  if (
    range &&
    values &&
    (range.rowCount !== values.length ||
      values.some((row) => row.length !== range.columnCount))
  ) {
    throw new WorksheetEditError('shape_mismatch');
  }
  return {
    worksheet,
    range,
    formulas,
    safety,
    widths: new Map(
      columns.map(({ index, format }) => [index, format.columnWidth]),
    ),
  };
}

/** Leaves table bounds and formula areas queued for the caller's sync. */
async function inspectContents(
  context: Excel.RequestContext,
  loaded: LoadedWorksheet,
  edit: WorksheetEdit,
): Promise<WorkbookState> {
  loadContents(loaded, edit);
  await context.sync();
  const state = checkContents(loaded, edit);
  if (state.safety) loadTableBounds(state.safety);
  if (state.formulas?.isNullObject === false) {
    state.formulas.areas.load('rowIndex,columnIndex,rowCount,columnCount');
  }
  return state;
}

async function readState(
  context: Excel.RequestContext,
  edit: WorksheetEdit,
  worksheetId: string,
): Promise<WorkbookState> {
  const loaded = loadWorksheet(context.workbook, edit, worksheetId);
  await context.sync();
  checkWorksheet(loaded);
  const state = await inspectContents(context, loaded, edit);
  await context.sync();
  return state;
}

function widthChanges(
  edit: WorksheetEdit,
  widths: ReadonlyMap<number, number>,
): ColumnWidthChange[] {
  return (edit.columnWidths ?? []).filter(
    (change) =>
      !('width' in change) ||
      columnIndexes(change.columns).some(
        (index) =>
          Math.abs((widths.get(index) ?? 0) - change.width) >
          WIDTH_TOLERANCE_POINTS,
      ),
  );
}

function assertSafeCells(
  state: WorkbookState,
  cells: ReturnType<typeof planCells> | undefined,
): void {
  if (!cells?.changes.length || !state.range || !state.safety) return;
  const writesFormula = cells.writes.some((row) =>
    row.some((cell) => typeof cell === 'string' && cell.startsWith('=')),
  );
  const refusal = cellTargetRefusal(state.range, state.safety, writesFormula);
  if (refusal) throw new WorksheetEditError(refusal);
}

function renamedTo(
  edit: WorksheetEdit,
  worksheet: Excel.Worksheet,
): string | undefined {
  return edit.newName === worksheet.name ? undefined : edit.newName;
}

/** Applied formulas must stay on the edited worksheet, see isSameSheetFormula. */
function assertSameSheetFormulas(edit: WorksheetEdit): void {
  const formulas = (edit.cells?.values.flat() ?? []).filter(isFormulaCell);
  if (!formulas.every(isSameSheetFormula)) {
    throw new WorksheetEditError('formula_unsupported');
  }
}

function planStateCells(edit: WorksheetEdit, state: WorkbookState) {
  const { range, formulas } = state;
  if (!range || !edit.cells) return undefined;
  const formulaCells = formulas
    ? formulaCellsIn(range, formulas)
    : new Set<string>();
  return planCells(range, edit.cells, formulaCells);
}

function planEdit(edit: WorksheetEdit, state: WorkbookState): EditPlan {
  assertSameSheetFormulas(edit);
  const cells = planStateCells(edit, state);
  const columnWidths = widthChanges(edit, state.widths);
  const newName = renamedTo(edit, state.worksheet);
  const cellChanges = cells?.changes ?? [];
  if (!cellChanges.length && !columnWidths.length && newName === undefined) {
    throw new WorksheetEditError('no_changes');
  }
  assertSafeCells(state, cells);
  const preview = {
    worksheetName: state.worksheet.name,
    cellChanges,
    columnWidths,
    newName,
  };
  return cellChanges.length > 0 ? { preview, ...cells } : { preview };
}

// Formulas hold constants as typed; values would change with volatile
// formulas such as NOW() and refuse every Apply.
function fingerprint({ worksheet, range, widths }: WorkbookState): string {
  return JSON.stringify([
    worksheet.id,
    worksheet.name,
    range?.address,
    range?.formulas,
    [...widths],
  ]);
}

function columnRange(worksheet: Excel.Worksheet, columns: string): Excel.Range {
  const indexes = columnIndexes(columns);
  const first = columnLetter(indexes[0]);
  const last = columnLetter(indexes[indexes.length - 1]);
  return worksheet.getRange(`${first}:${last}`);
}

async function writeEdit(
  context: Excel.RequestContext,
  state: WorkbookState,
  plan: EditPlan,
): Promise<void> {
  if (state.range && plan.writes) {
    writeCellGrid(state.range, plan.writes);
    // Autofit below must measure the new contents.
    await context.sync();
    state.range.load('hasSpill');
    await context.sync();
    // A written dynamic-array formula would change cells nobody confirmed.
    if (state.range.hasSpill !== false) {
      throw new WorksheetEditError('target_spill');
    }
  }
  for (const change of plan.preview.columnWidths) {
    const { format } = columnRange(state.worksheet, change.columns);
    if ('width' in change) format.columnWidth = change.width;
    else format.autofitColumns();
  }
  if (plan.preview.newName !== undefined) {
    state.worksheet.name = plan.preview.newName;
  }
  await context.sync();
}

async function restore(
  context: Excel.RequestContext,
  state: WorkbookState,
  plan: EditPlan,
  code: WorksheetEditErrorCode,
): Promise<never> {
  try {
    if (state.range && plan.restores) writeCellGrid(state.range, plan.restores);
    for (const [index, width] of state.widths) {
      state.worksheet.getRangeByIndexes(0, index, 1, 1).format.columnWidth =
        width;
    }
    state.worksheet.name = plan.preview.worksheetName;
    await context.sync();
  } catch {
    throw new WorksheetEditError('cleanup_failed');
  }
  throw new WorksheetEditError(code);
}

function failure(error: unknown): {
  readonly ok: false;
  readonly code: WorksheetEditErrorCode;
} {
  return {
    ok: false,
    code: error instanceof WorksheetEditError ? error.code : 'unavailable',
  };
}

interface ReadStage {
  readonly context: Excel.RequestContext;
  readonly loaded: LoadedWorksheet;
  state?: WorkbookState;
}

function reviewed(
  edit: WorksheetEdit,
  state: WorkbookState | undefined,
): WorksheetEditPrepareResult {
  if (!state) throw new WorksheetEditError('unavailable');
  return {
    ok: true,
    prepared: {
      edit,
      preview: planEdit(edit, state).preview,
      worksheetId: state.worksheet.id,
      fingerprint: fingerprint(state),
    },
  };
}

async function prepare(
  adapter: ExcelWorkbookAdapter,
  deletions: WorksheetDeletions,
  edit: WorksheetEdit,
): Promise<WorksheetEditPrepareResult> {
  try {
    return await adapter.runRead<ReadStage, WorksheetEditPrepareResult>({
      loadMetadata: async (context) => {
        await deletions.watch(context);
        return {
          context,
          loaded: loadWorksheet(context.workbook, edit, edit.worksheetName),
        };
      },
      validateMetadata: ({ loaded }) =>
        checkWorksheet(loaded, edit.worksheetName),
      loadData: async (stage) => {
        stage.state = await inspectContents(stage.context, stage.loaded, edit);
      },
      project: ({ state }) => reviewed(edit, state),
    });
  } catch (error) {
    return failure(error);
  }
}

async function apply(
  adapter: ExcelWorkbookAdapter,
  deletions: WorksheetDeletions,
  prepared: PreparedWorksheetEdit,
): Promise<WorksheetEditApplyResult> {
  const { edit, worksheetId } = prepared;
  try {
    return await adapter.runWrite(async (context) => {
      const state = await readState(context, edit, worksheetId);
      if (
        deletions.includes(worksheetId) ||
        fingerprint(state) !== prepared.fingerprint
      ) {
        throw new WorksheetEditError('target_changed');
      }
      const plan = planEdit(edit, state);
      try {
        await writeEdit(context, state, plan);
      } catch (error) {
        const code =
          error instanceof WorksheetEditError ? error.code : 'write_failed';
        return restore(context, state, plan, code);
      }
      return {
        ok: true as const,
        worksheetName: plan.preview.newName ?? plan.preview.worksheetName,
      };
    });
  } catch (error) {
    return failure(error);
  }
}

const unsupported = { ok: false, code: 'target_unsupported' } as const;

export function createWorksheetEditor(
  adapter: ExcelWorkbookAdapter,
  supportsApi: SupportsApi,
  deletions: WorksheetDeletions,
): WorksheetEditor {
  const supported = (edit: WorksheetEdit) =>
    supportsApi(EDIT_API_VERSION) &&
    (!edit.cells || supportsApi(SAFE_CELL_WRITE_API_VERSION));
  return {
    prepare: async (edit) => {
      if (!supported(edit)) return unsupported;
      // Checked here, after anonymization tokens were resolved.
      if (edit.newName !== undefined && !isValidWorksheetName(edit.newName)) {
        return { ok: false, code: 'name_invalid' };
      }
      return prepare(adapter, deletions, edit);
    },
    apply: async (prepared) =>
      supported(prepared.edit)
        ? apply(adapter, deletions, prepared)
        : unsupported,
  };
}
