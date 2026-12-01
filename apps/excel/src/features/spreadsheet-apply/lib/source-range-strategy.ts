import type { ExcelWorkbookAdapter } from "@/excel/host/workbook-adapter";
import { loadTargetTables } from "@/features/spreadsheet-apply/lib/load-target-tables";
import {
  planSourceTransformation,
  sourceTransformBounds,
  type SourceTransformPlan,
} from "@/features/spreadsheet-apply/lib/source-range-edit";
import {
  SpreadsheetWriteError,
  writeCellGrid,
} from "@/features/spreadsheet-apply/lib/write-proposal";
import type {
  SourceRangeTarget,
  SpreadsheetApplyErrorCode,
  SpreadsheetApplyResult,
  SpreadsheetApplyTargetPlanResult,
  SpreadsheetApplyTargetStrategy,
} from "@/features/spreadsheet-apply/model/apply-pipeline";
import {
  hasWorksheetBoundFormulas,
  type ExcelSpreadsheetProposal,
} from "@/features/spreadsheet-proposal/model/spreadsheet-proposal";
import {
  workbookSourceFingerprint,
  type WorkbookSourceSnapshot,
  type WorkbookSourceSnapshotRegistry,
} from "@/shared/model/workbook-source-snapshot";

const SAFE_TARGET_API_VERSION = "1.13";
type SupportsApi = (version: string) => boolean;
type TransformBounds = Extract<
  ReturnType<typeof sourceTransformBounds>,
  { ok: true }
>;
type ValidTransformPlan = Extract<SourceTransformPlan, { ok: true }>;

interface SourceInspection {
  readonly snapshot: WorkbookSourceSnapshot;
  readonly proposal: ExcelSpreadsheetProposal;
  readonly worksheet: Excel.Worksheet;
  readonly source: Excel.Range;
  readonly target: Excel.Range;
  readonly formulas: Excel.RangeAreas;
  readonly sourceTable?: Excel.Table;
  merged?: Excel.RangeAreas;
  tables?: ReturnType<typeof loadTargetTables>;
}

class SourceTargetError extends Error {
  constructor(readonly code: SpreadsheetApplyErrorCode) {
    super(code);
  }
}

function snapshotFor(
  proposal: ExcelSpreadsheetProposal,
  snapshots: WorkbookSourceSnapshotRegistry,
): WorkbookSourceSnapshot {
  const snapshot = proposal.sourceSnapshotId
    ? snapshots.get(proposal.sourceSnapshotId)
    : undefined;
  if (!snapshot) throw new SourceTargetError("source_unavailable");
  return snapshot;
}

function validBounds(
  proposal: ExcelSpreadsheetProposal,
  snapshot: WorkbookSourceSnapshot,
): TransformBounds {
  const bounds = sourceTransformBounds(proposal, snapshot);
  if (!bounds.ok) throw new SourceTargetError(bounds.code);
  return bounds;
}

function sourceRange(
  context: Excel.RequestContext,
  worksheet: Excel.Worksheet,
  snapshot: WorkbookSourceSnapshot,
): { range: Excel.Range; table?: Excel.Table } {
  if (snapshot.kind === "table" && snapshot.tableName) {
    const table = context.workbook.tables.getItem(
      snapshot.tableId ?? snapshot.tableName,
    );
    table.load("id,name,showHeaders");
    return { range: table.getRange(), table };
  }
  if (snapshot.kind === "used_range") {
    return { range: worksheet.getUsedRange(true) };
  }
  return {
    range: worksheet.getRangeByIndexes(
      snapshot.rowIndex,
      snapshot.columnIndex,
      snapshot.rowCount,
      snapshot.columnCount,
    ),
  };
}

function loadInspectionMetadata(
  context: Excel.RequestContext,
  proposal: ExcelSpreadsheetProposal,
  snapshot: WorkbookSourceSnapshot,
): SourceInspection {
  const bounds = validBounds(proposal, snapshot);
  const worksheet = context.workbook.worksheets.getItem(snapshot.worksheetName);
  worksheet.load("name,visibility");
  worksheet.protection.load("protected");
  const resolved = sourceRange(context, worksheet, snapshot);
  resolved.range.load("address,rowIndex,columnIndex,rowCount,columnCount");
  const target = worksheet.getRangeByIndexes(
    snapshot.rowIndex,
    snapshot.columnIndex,
    bounds.rowCount,
    bounds.columnCount,
  );
  target.load("address,rowIndex,columnIndex,rowCount,columnCount");
  return {
    snapshot,
    proposal,
    worksheet,
    source: resolved.range,
    target,
    formulas: target.getSpecialCellsOrNullObject("Formulas"),
    ...(resolved.table && { sourceTable: resolved.table }),
  };
}

function sameSourceMetadata(inspection: SourceInspection): boolean {
  const { source, snapshot, worksheet } = inspection;
  return (
    worksheet.name === snapshot.worksheetName &&
    source.address === snapshot.address &&
    source.rowIndex === snapshot.rowIndex &&
    source.columnIndex === snapshot.columnIndex &&
    source.rowCount === snapshot.rowCount &&
    source.columnCount === snapshot.columnCount
  );
}

function tableIdentityChanged(inspection: SourceInspection): boolean {
  if (inspection.snapshot.kind !== "table") return false;
  return (
    !inspection.snapshot.tableId ||
    inspection.sourceTable?.id !== inspection.snapshot.tableId
  );
}

function tableHeadersUnavailable(inspection: SourceInspection): boolean {
  if (inspection.snapshot.kind !== "table") return false;
  return (
    inspection.snapshot.tableHeadersVisible === false ||
    inspection.sourceTable?.showHeaders === false
  );
}

function validateInspectionMetadata(inspection: SourceInspection): void {
  if (!sameSourceMetadata(inspection)) {
    throw new SourceTargetError("source_resized");
  }
  if (inspection.worksheet.visibility !== "Visible") {
    throw new SourceTargetError("target_unavailable");
  }
  if (inspection.worksheet.protection.protected) {
    throw new SourceTargetError("target_protected");
  }
  if (tableIdentityChanged(inspection)) {
    throw new SourceTargetError("source_resized");
  }
  if (tableHeadersUnavailable(inspection)) {
    throw new SourceTargetError("target_unsafe");
  }
}

function loadInspectionData(inspection: SourceInspection): void {
  const { source, target, worksheet } = inspection;
  source.load("values,formulas");
  if (!inspection.formulas.isNullObject) {
    inspection.formulas.areas.load("rowIndex,columnIndex,rowCount,columnCount");
  }
  target.load("values,formulas,rowHidden,columnHidden,hasSpill");
  const merged = target.getMergedAreasOrNullObject();
  merged.load("isNullObject");
  inspection.merged = merged;
  inspection.tables = loadTargetTables(worksheet, target, target);
}

function hasContent(value: unknown): boolean {
  return value !== "" && value !== null && value !== undefined;
}

function expansionIsEmpty(inspection: SourceInspection): boolean {
  const start = inspection.snapshot.columnCount;
  const formulas = inspection.target.formulas as unknown[][];
  const values = inspection.target.values as unknown[][];
  return formulas.every((row, rowIndex) =>
    row
      .slice(start)
      .every(
        (formula, columnIndex) =>
          !hasContent(formula) &&
          !hasContent(values[rowIndex]?.[start + columnIndex]),
      ),
  );
}

function tablesAreSafe(inspection: SourceInspection): boolean {
  const tables = inspection.tables;
  if (
    !tables ||
    tables.adjacent.some((collection) => collection.items.length > 0)
  )
    return false;
  const { items } = tables.inside;
  if (inspection.snapshot.kind !== "table") return items.length === 0;
  return items.length === 1 && items[0]?.id === inspection.snapshot.tableId;
}

function validateInspectionData(inspection: SourceInspection): void {
  const currentFingerprint = workbookSourceFingerprint(
    inspection.source.values as unknown[][],
    inspection.source.formulas as unknown[][],
  );
  if (currentFingerprint !== inspection.snapshot.fingerprint) {
    throw new SourceTargetError("source_changed");
  }
  if (
    inspection.target.rowHidden !== false ||
    inspection.target.columnHidden !== false
  ) {
    throw new SourceTargetError("target_filtered");
  }
  // Office.js reports null when the range mixes spill and non-spill cells.
  if (inspection.target.hasSpill !== false) {
    throw new SourceTargetError("target_spill");
  }
  if (inspection.merged?.isNullObject === false || !tablesAreSafe(inspection)) {
    throw new SourceTargetError("target_unsafe");
  }
  if (!expansionIsEmpty(inspection)) {
    throw new SourceTargetError("target_occupied");
  }
}

function confirmationDetails(
  address: string,
  changedColumns: readonly string[],
) {
  return [
    { value: address },
    {
      labelKey: "spreadsheetProposal.transform.changedColumns",
      value: changedColumns.join(", "),
    },
  ];
}

function inspectedPlan(inspection: SourceInspection): ValidTransformPlan {
  validateInspectionData(inspection);
  const { snapshot, proposal, formulas } = inspection;
  const areas = formulas.isNullObject ? [] : formulas.areas.items;
  const plan = planSourceTransformation(proposal, snapshot, areas);
  if (!plan.ok) throw new SourceTargetError(plan.code);
  return plan;
}

function projectTarget(
  { snapshot, target }: SourceInspection,
  plan: ValidTransformPlan,
): SourceRangeTarget {
  return {
    kind: "source_range",
    sourceSnapshotId: snapshot.id,
    worksheetName: snapshot.worksheetName,
    sourceAddress: snapshot.address,
    address: target.address,
    rowIndex: snapshot.rowIndex,
    columnIndex: snapshot.columnIndex,
    rowCount: plan.rowCount,
    columnCount: plan.columnCount,
    changedColumns: plan.changedColumns,
    confirmationDetails: confirmationDetails(
      target.address,
      plan.changedColumns,
    ),
  };
}

function prepareTarget(
  workbook: ExcelWorkbookAdapter,
  proposal: ExcelSpreadsheetProposal,
  snapshot: WorkbookSourceSnapshot,
): Promise<SourceRangeTarget> {
  return workbook.runRead({
    loadMetadata: (context) =>
      loadInspectionMetadata(context, proposal, snapshot),
    validateMetadata: validateInspectionMetadata,
    loadData: loadInspectionData,
    project: (inspection) =>
      projectTarget(inspection, inspectedPlan(inspection)),
  });
}

function sameTarget(expected: SourceRangeTarget, current: SourceRangeTarget) {
  return (
    expected.sourceSnapshotId === current.sourceSnapshotId &&
    expected.sourceAddress === current.sourceAddress &&
    expected.address === current.address &&
    expected.rowCount === current.rowCount &&
    expected.columnCount === current.columnCount &&
    expected.changedColumns.join("\u0000") ===
      current.changedColumns.join("\u0000")
  );
}

async function inspectForWrite(
  context: Excel.RequestContext,
  proposal: ExcelSpreadsheetProposal,
  snapshot: WorkbookSourceSnapshot,
) {
  const inspection = loadInspectionMetadata(context, proposal, snapshot);
  await context.sync();
  validateInspectionMetadata(inspection);
  loadInspectionData(inspection);
  await context.sync();
  const plan = inspectedPlan(inspection);
  return { inspection, plan, target: projectTarget(inspection, plan) };
}

async function restoreSource(
  context: Excel.RequestContext,
  inspection: SourceInspection,
  plan: ValidTransformPlan,
  tableWasResized: boolean,
): Promise<never> {
  try {
    if (tableWasResized && inspection.sourceTable) {
      restoreTable(inspection, inspection.sourceTable, plan);
    } else {
      writeCellGrid(
        inspection.target,
        plan.edits.map((row) => row.map((cell) => cell.restore)),
      );
    }
    await context.sync();
  } catch {
    throw new SpreadsheetWriteError("cleanup_failed");
  }
  throw new SpreadsheetWriteError("write_failed");
}

function restoreTable(
  { snapshot, source, worksheet }: SourceInspection,
  table: Excel.Table,
  plan: ValidTransformPlan,
): void {
  const { rowIndex, columnIndex, rowCount, columnCount } = snapshot;
  table.resize(source);
  writeCellGrid(
    source,
    plan.edits.map((row) =>
      row.slice(0, columnCount).map((cell) => cell.restore),
    ),
  );
  // A cell write beside the restored table can make Excel auto-expand it again.
  worksheet
    .getRangeByIndexes(
      rowIndex,
      columnIndex + columnCount,
      rowCount,
      plan.columnCount - columnCount,
    )
    .clear("Contents");
}

async function writeTransformation(
  context: Excel.RequestContext,
  proposal: ExcelSpreadsheetProposal,
  expected: SourceRangeTarget,
  snapshot: WorkbookSourceSnapshot,
): Promise<SpreadsheetApplyResult> {
  const { inspection, plan, target } = await inspectForWrite(
    context,
    proposal,
    snapshot,
  );
  if (!sameTarget(expected, target)) {
    return { ok: false, code: "target_changed" };
  }
  const resizeTable =
    Boolean(inspection.sourceTable) && plan.columnCount > snapshot.columnCount;
  try {
    if (resizeTable) {
      inspection.sourceTable?.resize(inspection.target);
      await context.sync();
    }
    writeCellGrid(
      inspection.target,
      plan.edits.map((row) => row.map((cell) => cell.write)),
    );
    await context.sync();
    inspection.target.select();
    await context.sync();
    return {
      ok: true,
      worksheetName: target.worksheetName,
      address: target.address,
    };
  } catch {
    return restoreSource(context, inspection, plan, resizeTable);
  }
}

function errorCode(error: unknown): SpreadsheetApplyErrorCode {
  if (error instanceof SourceTargetError) return error.code;
  if (error instanceof SpreadsheetWriteError) return error.code;
  return "target_unavailable";
}

async function prepareSourceRange(
  proposal: ExcelSpreadsheetProposal,
  workbook: ExcelWorkbookAdapter,
  snapshots: WorkbookSourceSnapshotRegistry,
  supportsApi: SupportsApi,
): Promise<SpreadsheetApplyTargetPlanResult<SourceRangeTarget>> {
  if (!supportsApi(SAFE_TARGET_API_VERSION)) {
    return { ok: false, code: "target_unsupported" };
  }
  try {
    const snapshot = snapshotFor(proposal, snapshots);
    return {
      ok: true,
      target: await prepareTarget(workbook, proposal, snapshot),
    };
  } catch (error) {
    return { ok: false, code: errorCode(error) };
  }
}

async function applySourceRange(
  proposal: ExcelSpreadsheetProposal,
  target: SourceRangeTarget,
  workbook: ExcelWorkbookAdapter,
  snapshots: WorkbookSourceSnapshotRegistry,
  supportsApi: SupportsApi,
): Promise<SpreadsheetApplyResult> {
  if (!supportsApi(SAFE_TARGET_API_VERSION)) {
    return { ok: false, code: "target_unsupported" };
  }
  try {
    const snapshot = snapshotFor(proposal, snapshots);
    const result = await workbook.runWrite((context) =>
      writeTransformation(context, proposal, target, snapshot),
    );
    if (result.ok) snapshots.delete(snapshot.id);
    return result;
  } catch (error) {
    return { ok: false, code: errorCode(error) };
  }
}

export function createSourceRangeStrategy(
  workbook: ExcelWorkbookAdapter,
  snapshots: WorkbookSourceSnapshotRegistry,
  supportsApi: SupportsApi,
): SpreadsheetApplyTargetStrategy<SourceRangeTarget> {
  return {
    // Formula proposals have no other safe target. Keep the action that explains an expired source.
    isAvailable: (proposal) =>
      hasWorksheetBoundFormulas(proposal) ||
      Boolean(
        proposal.sourceSnapshotId && snapshots.get(proposal.sourceSnapshotId),
      ),
    prepare: (proposal) =>
      prepareSourceRange(proposal, workbook, snapshots, supportsApi),
    apply: (proposal, target) =>
      applySourceRange(proposal, target, workbook, snapshots, supportsApi),
  };
}
