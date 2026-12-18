import type { ExcelWorkbookAdapter } from '@/features/excel-workbook/host/workbook-adapter';
import type { WorksheetDeletions } from '@/features/excel-workbook/tools/worksheet-edit/lib/worksheet-deletions';

// Worksheet lookup by name or ID, used ranges (1.4) and deletion events (1.7).
const DELETE_API_VERSION = '1.7';

export type WorksheetDeleteErrorCode =
  | 'worksheet_missing'
  | 'worksheet_hidden'
  | 'last_worksheet'
  | 'target_changed'
  | 'delete_failed'
  | 'target_unsupported'
  | 'unavailable';

export interface PreparedWorksheetDeletion {
  /** Apply deletes this worksheet, not whichever one has the name then. */
  readonly worksheetId: string;
  readonly worksheetName: string;
  /** The range with content or formatting, or null when there is none. */
  readonly usedAddress: string | null;
}

export type WorksheetDeletionResult<Success> =
  Success | { readonly ok: false; readonly code: WorksheetDeleteErrorCode };

export interface WorksheetDeleter {
  prepare(worksheetName: string): Promise<
    WorksheetDeletionResult<{
      readonly ok: true;
      readonly prepared: PreparedWorksheetDeletion;
    }>
  >;
  apply(prepared: PreparedWorksheetDeletion): Promise<
    WorksheetDeletionResult<{
      readonly ok: true;
      readonly worksheetName: string;
    }>
  >;
}

interface LoadedWorksheet {
  readonly worksheet: Excel.Worksheet;
  readonly worksheets: Excel.WorksheetCollection;
  used?: Excel.Range;
}

class WorksheetDeleteError extends Error {
  constructor(readonly code: WorksheetDeleteErrorCode) {
    super(code);
  }
}

/** `key` is the worksheet's name at Review and its reviewed ID at Apply. */
function loadWorksheet(workbook: Excel.Workbook, key: string): LoadedWorksheet {
  const worksheet = workbook.worksheets.getItemOrNullObject(key);
  worksheet.load('id,name,visibility');
  const { worksheets } = workbook;
  worksheets.load('items/visibility');
  return { worksheet, worksheets };
}

const isVisible = (worksheet: Excel.Worksheet) =>
  String(worksheet.visibility) === 'Visible';

/**
 * `getItemOrNullObject` also matches IDs, so at Review the worksheet found
 * must carry the requested name; a model-supplied ID must not reach another
 * worksheet than the card shows.
 */
function checkWorksheet(
  { worksheet, worksheets }: LoadedWorksheet,
  requestedName?: string,
): void {
  if (
    worksheet.isNullObject ||
    (requestedName !== undefined &&
      worksheet.name.toLowerCase() !== requestedName.toLowerCase())
  ) {
    throw new WorksheetDeleteError('worksheet_missing');
  }
  if (!isVisible(worksheet)) throw new WorksheetDeleteError('worksheet_hidden');
  // Excel refuses to delete the last visible worksheet.
  if (worksheets.items.filter(isVisible).length < 2) {
    throw new WorksheetDeleteError('last_worksheet');
  }
}

function loadUsedRange(loaded: LoadedWorksheet): void {
  // Formatting counts: a formatted template is not empty.
  loaded.used = loaded.worksheet.getUsedRangeOrNullObject(false);
  loaded.used.load('address');
}

function project({
  worksheet,
  used,
}: LoadedWorksheet): PreparedWorksheetDeletion {
  return {
    worksheetId: worksheet.id,
    worksheetName: worksheet.name,
    usedAddress: !used || used.isNullObject ? null : used.address,
  };
}

function failure(error: unknown) {
  return {
    ok: false as const,
    code:
      error instanceof WorksheetDeleteError
        ? error.code
        : ('unavailable' as const),
  };
}

const prepareDeletion =
  (
    adapter: ExcelWorkbookAdapter,
    deletions: WorksheetDeletions,
  ): WorksheetDeleter['prepare'] =>
  async (worksheetName) => {
    try {
      const prepared = await adapter.runRead({
        loadMetadata: async (context) => {
          await deletions.watch(context);
          return loadWorksheet(context.workbook, worksheetName);
        },
        validateMetadata: (loaded) => checkWorksheet(loaded, worksheetName),
        loadData: loadUsedRange,
        project,
      });
      return { ok: true, prepared };
    } catch (error) {
      return failure(error);
    }
  };

async function deleteReviewed(
  context: Excel.RequestContext,
  deletions: WorksheetDeletions,
  reviewed: PreparedWorksheetDeletion,
): Promise<void> {
  // Excel for Mac can give a new worksheet the ID of a deleted one.
  if (deletions.includes(reviewed.worksheetId)) {
    throw new WorksheetDeleteError('target_changed');
  }
  const loaded = loadWorksheet(context.workbook, reviewed.worksheetId);
  await context.sync();
  checkWorksheet(loaded);
  loadUsedRange(loaded);
  await context.sync();
  const current = project(loaded);
  if (
    current.worksheetName !== reviewed.worksheetName ||
    current.usedAddress !== reviewed.usedAddress
  ) {
    throw new WorksheetDeleteError('target_changed');
  }
  loaded.worksheet.delete();
  try {
    await context.sync();
  } catch {
    // Workbook structure protection is the usual cause.
    throw new WorksheetDeleteError('delete_failed');
  }
}

const applyDeletion =
  (
    adapter: ExcelWorkbookAdapter,
    deletions: WorksheetDeletions,
  ): WorksheetDeleter['apply'] =>
  async (reviewed) => {
    try {
      await adapter.runWrite((context) =>
        deleteReviewed(context, deletions, reviewed),
      );
      return { ok: true, worksheetName: reviewed.worksheetName };
    } catch (error) {
      return failure(error);
    }
  };

const unsupported = { ok: false, code: 'target_unsupported' } as const;

export function createWorksheetDeleter(
  adapter: ExcelWorkbookAdapter,
  supportsApi: (version: string) => boolean,
  deletions: WorksheetDeletions,
): WorksheetDeleter {
  const prepare = prepareDeletion(adapter, deletions);
  const apply = applyDeletion(adapter, deletions);
  return {
    prepare: async (name) =>
      supportsApi(DELETE_API_VERSION) ? prepare(name) : unsupported,
    apply: async (reviewed) =>
      supportsApi(DELETE_API_VERSION) ? apply(reviewed) : unsupported,
  };
}
