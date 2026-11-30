import type { ExcelWorkbookAdapter } from "@/excel/host/workbook-adapter";
import type { SpreadsheetCell } from "@ayunis/spreadsheet-format";
import type {
  SpreadsheetApplyResult,
  SpreadsheetApplyTargetStrategy,
} from "@/features/spreadsheet-apply/model/apply-pipeline";
import type { ExcelSpreadsheetProposal } from "@/features/spreadsheet-proposal/model/spreadsheet-proposal";

const MAX_WORKSHEET_NAME_LENGTH = 31;
const ROWS_PER_BATCH = 500;
const FALLBACK_WORKSHEET_NAME = "Ayunis table";
const INVALID_WORKSHEET_NAME = /[\\/?*:[\]]/g;

class SpreadsheetWriteError extends Error {
  constructor(readonly code: "write_failed" | "cleanup_failed") {
    super(code);
  }
}

function trimBoundaryApostrophes(value: string): string {
  let start = 0;
  let end = value.length;
  while (value[start] === "'") start += 1;
  while (value[end - 1] === "'") end -= 1;
  return value.slice(start, end).trim();
}

function sanitizedBaseName(title: string): string {
  const sanitized = trimBoundaryApostrophes(
    title.replace(INVALID_WORKSHEET_NAME, "").replace(/\s+/g, " ").trim(),
  );
  if (!sanitized || sanitized.toLowerCase() === "history") {
    return FALLBACK_WORKSHEET_NAME;
  }
  const candidate = trimBoundaryApostrophes(
    sanitized.slice(0, MAX_WORKSHEET_NAME_LENGTH).trimEnd(),
  );
  return !candidate || candidate.toLowerCase() === "history"
    ? FALLBACK_WORKSHEET_NAME
    : candidate;
}

export function planWorksheetName(
  title: string,
  existingNames: readonly string[],
): string {
  const base = sanitizedBaseName(title);
  const existing = new Set(existingNames.map((name) => name.toLowerCase()));
  if (!existing.has(base.toLowerCase())) return base;
  for (let index = 2; ; index += 1) {
    const suffix = ` (${index})`;
    const prefix = base
      .slice(0, MAX_WORKSHEET_NAME_LENGTH - suffix.length)
      .trimEnd();
    const candidate = `${prefix}${suffix}`;
    if (!existing.has(candidate.toLowerCase())) return candidate;
  }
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

function tableAddress(rowCount: number, columnCount: number): string {
  return `A1:${columnName(columnCount)}${rowCount + 1}`;
}

function rowBatchAddress(
  startIndex: number,
  rowCount: number,
  columnCount: number,
): string {
  const firstRow = startIndex + 2;
  return `A${firstRow}:${columnName(columnCount)}${firstRow + rowCount - 1}`;
}

// Spreadsheet cells intentionally preserve their validated scalar type for Excel.
// eslint-disable-next-line sonarjs/function-return-type
function safeFormulaCell(cell: SpreadsheetCell): SpreadsheetCell {
  if (typeof cell !== "string") return cell;
  return /^[+-]/.test(cell) ? `'${cell}` : cell;
}

function literalHeaderCell(cell: string): string {
  return `'${cell}`;
}

async function writeRows(
  context: Excel.RequestContext,
  worksheet: Excel.Worksheet,
  proposal: ExcelSpreadsheetProposal,
): Promise<void> {
  const { rows, columns } = proposal.content;
  for (let start = 0; start < rows.length; start += ROWS_PER_BATCH) {
    const batch = rows.slice(start, start + ROWS_PER_BATCH);
    const address = rowBatchAddress(start, batch.length, columns.length);
    worksheet.getRange(address).formulas = batch.map((row) =>
      row.map(safeFormulaCell),
    );
    await context.sync();
  }
}

async function deletePartialWorksheet(
  context: Excel.RequestContext,
  worksheet: Excel.Worksheet,
): Promise<never> {
  try {
    worksheet.delete();
    await context.sync();
  } catch {
    throw new SpreadsheetWriteError("cleanup_failed");
  }
  throw new SpreadsheetWriteError("write_failed");
}

async function writeProposal(
  context: Excel.RequestContext,
  proposal: ExcelSpreadsheetProposal,
): Promise<SpreadsheetApplyResult> {
  const worksheets = context.workbook.worksheets;
  worksheets.load("items/name");
  await context.sync();
  const worksheetName = planWorksheetName(
    proposal.title,
    worksheets.items.map((worksheet) => worksheet.name),
  );
  const worksheet = worksheets.add(worksheetName);
  try {
    await context.sync();
  } catch {
    throw new SpreadsheetWriteError("write_failed");
  }
  const address = tableAddress(
    proposal.content.rows.length,
    proposal.content.columns.length,
  );
  try {
    worksheet.getRange(
      `A1:${columnName(proposal.content.columns.length)}1`,
    ).values = [proposal.content.columns.map(literalHeaderCell)];
    await context.sync();
    await writeRows(context, worksheet, proposal);
    worksheet.tables.add(address, true);
    worksheet.getRange(address).format.autofitColumns();
    worksheet.activate();
    worksheet.getRange(address).select();
    await context.sync();
    return { ok: true, worksheetName, address };
  } catch {
    return deletePartialWorksheet(context, worksheet);
  }
}

export function createNewWorksheetStrategy(
  workbook: ExcelWorkbookAdapter,
): SpreadsheetApplyTargetStrategy {
  return {
    async apply(proposal) {
      try {
        return await workbook.runWrite((context) =>
          writeProposal(context, proposal),
        );
      } catch (error) {
        return {
          ok: false,
          code:
            error instanceof SpreadsheetWriteError
              ? error.code
              : "write_failed",
        };
      }
    },
  };
}
