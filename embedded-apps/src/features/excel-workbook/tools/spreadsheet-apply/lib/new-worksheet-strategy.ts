import type { ExcelWorkbookAdapter } from '@/features/excel-workbook/host/workbook-adapter';
import {
  SpreadsheetWriteError,
  writeProposalToRange,
} from '@/features/excel-workbook/tools/spreadsheet-apply/lib/write-proposal';
import type {
  NewWorksheetTarget,
  SpreadsheetApplyResult,
  SpreadsheetApplyTargetPlanResult,
  SpreadsheetApplyTargetStrategy,
} from '@/features/excel-workbook/tools/spreadsheet-apply/model/apply-pipeline';
import {
  hasWorksheetBoundFormulas,
  type ExcelSpreadsheetProposal,
} from '@/features/excel-workbook/tools/spreadsheet-proposal/model/spreadsheet-proposal';

const MAX_WORKSHEET_NAME_LENGTH = 31;
const FALLBACK_WORKSHEET_NAME = 'Ayunis table';
const INVALID_WORKSHEET_NAME = /[\\/?*:[\]]/g;
function trimBoundaryApostrophes(value: string): string {
  let start = 0;
  let end = value.length;
  while (value[start] === "'") start += 1;
  while (value[end - 1] === "'") end -= 1;
  return value.slice(start, end).trim();
}

function sanitizedBaseName(title: string): string {
  const sanitized = trimBoundaryApostrophes(
    title.replace(INVALID_WORKSHEET_NAME, '').replace(/\s+/g, ' ').trim(),
  );
  if (!sanitized || sanitized.toLowerCase() === 'history') {
    return FALLBACK_WORKSHEET_NAME;
  }
  const candidate = trimBoundaryApostrophes(
    sanitized.slice(0, MAX_WORKSHEET_NAME_LENGTH).trimEnd(),
  );
  return !candidate || candidate.toLowerCase() === 'history'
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
  let result = '';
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

async function deletePartialWorksheet(
  context: Excel.RequestContext,
  worksheet: Excel.Worksheet,
): Promise<never> {
  try {
    worksheet.delete();
    await context.sync();
  } catch {
    throw new SpreadsheetWriteError('cleanup_failed');
  }
  throw new SpreadsheetWriteError('write_failed');
}

async function writeProposal(
  context: Excel.RequestContext,
  proposal: ExcelSpreadsheetProposal,
): Promise<SpreadsheetApplyResult> {
  const worksheets = context.workbook.worksheets;
  worksheets.load('items/name');
  await context.sync();
  const worksheetName = planWorksheetName(
    proposal.title,
    worksheets.items.map((worksheet) => worksheet.name),
  );
  const worksheet = worksheets.add(worksheetName);
  try {
    await context.sync();
  } catch {
    throw new SpreadsheetWriteError('write_failed');
  }
  const address = tableAddress(
    proposal.content.rows.length,
    proposal.content.columns.length,
  );
  try {
    const range = worksheet.getRange(address);
    await writeProposalToRange(context, worksheet, proposal, {
      address,
      rowIndex: 0,
      columnIndex: 0,
      range,
      autofitColumns: true,
      activateWorksheet: true,
      clearOnFailure: false,
    });
    return { ok: true, worksheetName, address };
  } catch {
    return deletePartialWorksheet(context, worksheet);
  }
}

export function createNewWorksheetStrategy(
  workbook: ExcelWorkbookAdapter,
): SpreadsheetApplyTargetStrategy<NewWorksheetTarget> {
  return {
    isAvailable: (proposal) => !hasWorksheetBoundFormulas(proposal),
    prepare(
      proposal,
    ): Promise<SpreadsheetApplyTargetPlanResult<NewWorksheetTarget>> {
      if (hasWorksheetBoundFormulas(proposal)) {
        return Promise.resolve({ ok: false, code: 'source_formula_target' });
      }
      return Promise.resolve({ ok: true, target: { kind: 'new_worksheet' } });
    },
    async apply(proposal) {
      if (hasWorksheetBoundFormulas(proposal)) {
        return { ok: false, code: 'source_formula_target' };
      }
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
              : 'write_failed',
        };
      }
    },
  };
}
