import type { SpreadsheetCell } from "@ayunis/spreadsheet-format";
import { rebaseFormula } from "@/features/spreadsheet-apply/lib/rebase-formula";
import type { ExcelSpreadsheetProposal } from "@/features/spreadsheet-proposal/model/spreadsheet-proposal";

const ROWS_PER_BATCH = 500;

export interface SpreadsheetWriteTarget {
  readonly address: string;
  readonly rowIndex: number;
  readonly columnIndex: number;
  readonly range: Excel.Range;
  readonly autofitColumns: boolean;
  readonly activateWorksheet: boolean;
  readonly clearOnFailure: boolean;
}

export class SpreadsheetWriteError extends Error {
  constructor(readonly code: "write_failed" | "cleanup_failed") {
    super(code);
  }
}

// Spreadsheet cells intentionally preserve their validated scalar type for Excel.
// eslint-disable-next-line sonarjs/function-return-type
function safeFormulaCell(
  cell: SpreadsheetCell,
  target: Pick<SpreadsheetWriteTarget, "rowIndex" | "columnIndex">,
): SpreadsheetCell {
  // Office ignores null in formula grids. An empty string clears the cell.
  if (cell === null) return "";
  if (typeof cell !== "string") return cell;
  return /^[+-]/.test(cell)
    ? `'${cell}`
    : rebaseFormula(cell, target.rowIndex, target.columnIndex);
}

function literalHeaderCell(cell: string): string {
  return `'${cell}`;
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

export function rangeAddress(
  rowIndex: number,
  columnIndex: number,
  rowCount: number,
  columnCount: number,
): string {
  const first = `${columnName(columnIndex + 1)}${rowIndex + 1}`;
  const last = `${columnName(columnIndex + columnCount)}${rowIndex + rowCount}`;
  return `${first}:${last}`;
}

export function writeCellGrid(
  range: Pick<Excel.Range, "formulas" | "values">,
  cells: SpreadsheetCell[][],
): void {
  if (!cells.some((row) => row.some((cell) => typeof cell === "boolean"))) {
    range.formulas = cells;
    return;
  }
  // Use raw values for logical constants. Null entries leave the other cells untouched.
  range.formulas = cells.map((row) =>
    row.map((cell) => (typeof cell === "boolean" ? null : cell)),
  );
  range.values = cells.map((row) =>
    row.map((cell) => (typeof cell === "boolean" ? cell : null)),
  );
}

async function writeRows(
  context: Excel.RequestContext,
  worksheet: Excel.Worksheet,
  proposal: ExcelSpreadsheetProposal,
  target: SpreadsheetWriteTarget,
): Promise<void> {
  const { rows, columns } = proposal.content;
  for (let start = 0; start < rows.length; start += ROWS_PER_BATCH) {
    const batch = rows.slice(start, start + ROWS_PER_BATCH);
    const address = rangeAddress(
      target.rowIndex + start + 1,
      target.columnIndex,
      batch.length,
      columns.length,
    );
    writeCellGrid(
      worksheet.getRange(address),
      batch.map((row) => row.map((cell) => safeFormulaCell(cell, target))),
    );
    await context.sync();
  }
}

async function clearPartialRange(
  context: Excel.RequestContext,
  target: SpreadsheetWriteTarget,
  table: Excel.Table | undefined,
): Promise<never> {
  try {
    table?.delete();
    target.range.clear("Contents");
    await context.sync();
  } catch {
    throw new SpreadsheetWriteError("cleanup_failed");
  }
  throw new SpreadsheetWriteError("write_failed");
}

export async function writeProposalToRange(
  context: Excel.RequestContext,
  worksheet: Excel.Worksheet,
  proposal: ExcelSpreadsheetProposal,
  target: SpreadsheetWriteTarget,
): Promise<void> {
  let createdTable: Excel.Table | undefined;
  try {
    const headerAddress = rangeAddress(
      target.rowIndex,
      target.columnIndex,
      1,
      proposal.content.columns.length,
    );
    worksheet.getRange(headerAddress).values = [
      proposal.content.columns.map(literalHeaderCell),
    ];
    await context.sync();
    await writeRows(context, worksheet, proposal, target);
    const pendingTable = worksheet.tables.add(target.address, true);
    await context.sync();
    createdTable = pendingTable;
    if (target.autofitColumns) target.range.format.autofitColumns();
    if (target.activateWorksheet) worksheet.activate();
    target.range.select();
    await context.sync();
  } catch (error) {
    if (!target.clearOnFailure) throw error;
    return clearPartialRange(context, target, createdTable);
  }
}
