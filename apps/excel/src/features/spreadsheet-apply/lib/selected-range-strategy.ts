import type {
  SpreadsheetApplyErrorCode,
  SpreadsheetApplyResult,
  SpreadsheetApplyTargetPlanResult,
  SpreadsheetApplyTargetStrategy,
  SelectedRangeTarget,
} from "@/features/spreadsheet-apply/model/apply-pipeline";
import {
  SpreadsheetWriteError,
  writeProposalToRange,
} from "@/features/spreadsheet-apply/lib/write-proposal";
import type { ExcelSpreadsheetProposal } from "@/features/spreadsheet-proposal/model/spreadsheet-proposal";
import type { ExcelWorkbookAdapter } from "@/excel/host/workbook-adapter";

const SAFE_TARGET_API_VERSION = "1.13";
const MAX_WORKSHEET_ROWS = 1_048_576;
const MAX_WORKSHEET_COLUMNS = 16_384;

type SupportsApi = (version: string) => boolean;

interface TargetInspection {
  readonly selection: Excel.Range;
  readonly worksheet: Excel.Worksheet;
  target?: Excel.Range;
  merged?: Excel.RangeAreas;
  tables?: readonly Excel.TableScopedCollection[];
}

class TargetInspectionError extends Error {
  constructor(readonly code: SpreadsheetApplyErrorCode) {
    super(code);
  }
}

interface RangeCoordinates {
  readonly rowIndex: number;
  readonly columnIndex: number;
  readonly rowCount: number;
  readonly columnCount: number;
}

function targetDimensions(proposal: ExcelSpreadsheetProposal) {
  return {
    rowCount: proposal.content.rows.length + 1,
    columnCount: proposal.content.columns.length,
  };
}

function loadSelection(context: Excel.RequestContext): TargetInspection {
  const selection = context.workbook.getSelectedRange();
  selection.load("address,rowCount,columnCount,rowIndex,columnIndex");
  selection.worksheet.load("name");
  return { selection, worksheet: selection.worksheet };
}

function isSingleCell(selection: Excel.Range): boolean {
  return selection.rowCount === 1 && selection.columnCount === 1;
}

function validateSelection(
  inspection: TargetInspection,
  proposal: ExcelSpreadsheetProposal,
): void {
  const { selection } = inspection;
  if (!isSingleCell(selection)) {
    throw new TargetInspectionError("selection_invalid");
  }
  const dimensions = targetDimensions(proposal);
  if (
    selection.rowIndex + dimensions.rowCount > MAX_WORKSHEET_ROWS ||
    selection.columnIndex + dimensions.columnCount > MAX_WORKSHEET_COLUMNS
  ) {
    throw new TargetInspectionError("target_unsafe");
  }
}

function rangeWhen(
  condition: boolean,
  worksheet: Excel.Worksheet,
  coordinates: RangeCoordinates,
): Excel.Range[] {
  const { rowIndex, columnIndex, rowCount, columnCount } = coordinates;
  return condition
    ? [
        worksheet.getRangeByIndexes(
          rowIndex,
          columnIndex,
          rowCount,
          columnCount,
        ),
      ]
    : [];
}

function neighboringRanges(
  worksheet: Excel.Worksheet,
  selection: Excel.Range,
  proposal: ExcelSpreadsheetProposal,
): Excel.Range[] {
  const { rowCount, columnCount } = targetDimensions(proposal);
  return [
    ...rangeWhen(selection.rowIndex > 0, worksheet, {
      rowIndex: selection.rowIndex - 1,
      columnIndex: selection.columnIndex,
      rowCount: 1,
      columnCount,
    }),
    ...rangeWhen(
      selection.rowIndex + rowCount < MAX_WORKSHEET_ROWS,
      worksheet,
      {
        rowIndex: selection.rowIndex + rowCount,
        columnIndex: selection.columnIndex,
        rowCount: 1,
        columnCount,
      },
    ),
    ...rangeWhen(selection.columnIndex > 0, worksheet, {
      rowIndex: selection.rowIndex,
      columnIndex: selection.columnIndex - 1,
      rowCount,
      columnCount: 1,
    }),
    ...rangeWhen(
      selection.columnIndex + columnCount < MAX_WORKSHEET_COLUMNS,
      worksheet,
      {
        rowIndex: selection.rowIndex,
        columnIndex: selection.columnIndex + columnCount,
        rowCount,
        columnCount: 1,
      },
    ),
  ];
}

function loadTables(ranges: readonly Excel.Range[]) {
  return ranges.map((range) => {
    const tables = range.getTables(false);
    tables.load("items/name");
    return tables;
  });
}

function loadTarget(
  inspection: TargetInspection,
  proposal: ExcelSpreadsheetProposal,
): void {
  const { rowCount, columnCount } = targetDimensions(proposal);
  const { selection, worksheet } = inspection;
  const target = worksheet.getRangeByIndexes(
    selection.rowIndex,
    selection.columnIndex,
    rowCount,
    columnCount,
  );
  target.load("address,formulas,values,rowHidden,columnHidden");
  worksheet.protection.load("protected");
  const merged = target.getMergedAreasOrNullObject();
  merged.load("isNullObject");
  const tables = loadTables([
    target,
    ...neighboringRanges(worksheet, selection, proposal),
  ]);
  inspection.target = target;
  inspection.merged = merged;
  inspection.tables = tables;
}

function hasContent(formulas: unknown[][]): boolean {
  return formulas.some((row) =>
    row.some((cell) => cell !== "" && cell !== null),
  );
}

function hasUnsafeStructure(inspection: TargetInspection): boolean {
  return (
    inspection.merged?.isNullObject === false ||
    inspection.tables?.some((collection) => collection.items.length > 0) ===
      true
  );
}

function targetHasContent(target: Excel.Range): boolean {
  return (
    hasContent(target.formulas as unknown[][]) ||
    hasContent(target.values as unknown[][])
  );
}

function validatedTarget(inspection: TargetInspection): Excel.Range {
  const { target, merged, tables, worksheet } = inspection;
  if (!target || !merged || !tables) {
    throw new TargetInspectionError("target_unavailable");
  }
  if (worksheet.protection.protected) {
    throw new TargetInspectionError("target_protected");
  }
  if (target.rowHidden !== false || target.columnHidden !== false) {
    throw new TargetInspectionError("target_filtered");
  }
  if (hasUnsafeStructure(inspection)) {
    throw new TargetInspectionError("target_unsafe");
  }
  if (targetHasContent(target)) {
    throw new TargetInspectionError("target_occupied");
  }
  return target;
}

function projectTarget(
  inspection: TargetInspection,
  proposal: ExcelSpreadsheetProposal,
): SelectedRangeTarget {
  const target = validatedTarget(inspection);
  const dimensions = targetDimensions(proposal);
  return {
    kind: "selected_range",
    worksheetName: inspection.worksheet.name,
    address: target.address,
    anchorAddress: inspection.selection.address,
    rowIndex: inspection.selection.rowIndex,
    columnIndex: inspection.selection.columnIndex,
    ...dimensions,
  };
}

function prepareTarget(
  workbook: ExcelWorkbookAdapter,
  proposal: ExcelSpreadsheetProposal,
): Promise<SelectedRangeTarget> {
  return workbook.runRead({
    loadMetadata: loadSelection,
    validateMetadata: (inspection) => validateSelection(inspection, proposal),
    loadData: (inspection) => loadTarget(inspection, proposal),
    project: (inspection) => projectTarget(inspection, proposal),
  });
}

function assertExpectedSelection(
  { selection, worksheet }: TargetInspection,
  expected: SelectedRangeTarget,
): void {
  if (
    !isSingleCell(selection) ||
    worksheet.name !== expected.worksheetName ||
    selection.address !== expected.anchorAddress ||
    selection.rowIndex !== expected.rowIndex ||
    selection.columnIndex !== expected.columnIndex
  ) {
    throw new TargetInspectionError("target_changed");
  }
}

function sameRectangle(
  expected: SelectedRangeTarget,
  current: SelectedRangeTarget,
): boolean {
  return (
    expected.address === current.address &&
    expected.rowCount === current.rowCount &&
    expected.columnCount === current.columnCount
  );
}

async function inspectTargetForWrite(
  context: Excel.RequestContext,
  proposal: ExcelSpreadsheetProposal,
  expected: SelectedRangeTarget,
): Promise<{
  target: Excel.Range;
  plan: SelectedRangeTarget;
  worksheet: Excel.Worksheet;
}> {
  try {
    const inspection = loadSelection(context);
    await context.sync();
    assertExpectedSelection(inspection, expected);
    validateSelection(inspection, proposal);
    loadTarget(inspection, proposal);
    await context.sync();
    return {
      target: validatedTarget(inspection),
      plan: projectTarget(inspection, proposal),
      worksheet: inspection.worksheet,
    };
  } catch (error) {
    if (error instanceof TargetInspectionError) throw error;
    throw new TargetInspectionError("target_unavailable");
  }
}

async function applyTarget(
  context: Excel.RequestContext,
  proposal: ExcelSpreadsheetProposal,
  expected: SelectedRangeTarget,
): Promise<SpreadsheetApplyResult> {
  const current = await inspectTargetForWrite(context, proposal, expected);
  if (!sameRectangle(expected, current.plan)) {
    return { ok: false, code: "target_changed" };
  }
  await writeProposalToRange(context, current.worksheet, proposal, {
    address: current.plan.address,
    rowIndex: current.plan.rowIndex,
    columnIndex: current.plan.columnIndex,
    range: current.target,
    autofitColumns: false,
    activateWorksheet: false,
    clearOnFailure: true,
  });
  return {
    ok: true,
    worksheetName: current.plan.worksheetName,
    address: current.plan.address,
  };
}

function supportsSafeInspection(supportsApi: SupportsApi): boolean {
  return supportsApi(SAFE_TARGET_API_VERSION);
}

function errorCode(error: unknown): SpreadsheetApplyErrorCode {
  return error instanceof TargetInspectionError
    ? error.code
    : "target_unavailable";
}

function applyErrorCode(error: unknown): SpreadsheetApplyErrorCode {
  if (error instanceof TargetInspectionError) return error.code;
  if (error instanceof SpreadsheetWriteError) return error.code;
  return "write_failed";
}

export function createSelectedRangeStrategy(
  workbook: ExcelWorkbookAdapter,
  supportsApi: SupportsApi,
): SpreadsheetApplyTargetStrategy<SelectedRangeTarget> {
  return {
    async prepare(
      proposal,
    ): Promise<SpreadsheetApplyTargetPlanResult<SelectedRangeTarget>> {
      if (!supportsSafeInspection(supportsApi)) {
        return { ok: false, code: "target_unsupported" };
      }
      try {
        return { ok: true, target: await prepareTarget(workbook, proposal) };
      } catch (error) {
        return { ok: false, code: errorCode(error) };
      }
    },
    async apply(proposal, target) {
      if (!supportsSafeInspection(supportsApi)) {
        return { ok: false, code: "target_unsupported" };
      }
      try {
        return await workbook.runWrite((context) =>
          applyTarget(context, proposal, target),
        );
      } catch (error) {
        return {
          ok: false,
          code: applyErrorCode(error),
        };
      }
    },
  };
}
