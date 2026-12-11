export type WorkbookWriteOperation<Result> = (
  context: Excel.RequestContext,
) => Promise<Result>;

export interface WorkbookReadOperation<Loaded, Result> {
  loadMetadata(context: Excel.RequestContext): Loaded | Promise<Loaded>;
  validateMetadata(loaded: Loaded): void | Promise<void>;
  loadData(loaded: Loaded): void | Promise<void>;
  project(loaded: Loaded): Result | Promise<Result>;
}

/**
 * The only boundary through which later workbook domain work reaches Office.js.
 * Read and write semantics stay in their feature tickets; this host only owns
 * the request-context lifetime and synchronization point.
 */
export interface ExcelWorkbookAdapter {
  runRead<Loaded, Result>(
    operation: WorkbookReadOperation<Loaded, Result>,
  ): Promise<Result>;
  runWrite<Result>(operation: WorkbookWriteOperation<Result>): Promise<Result>;
}

async function runRead<Loaded, Result>(
  operation: WorkbookReadOperation<Loaded, Result>,
): Promise<Result> {
  return Excel.run(async (context) => {
    const loaded = await operation.loadMetadata(context);
    await context.sync();
    await operation.validateMetadata(loaded);
    await operation.loadData(loaded);
    await context.sync();
    return operation.project(loaded);
  });
}

async function runWrite<Result>(
  operation: WorkbookWriteOperation<Result>,
): Promise<Result> {
  return Excel.run(async (context) => {
    const result = await operation(context);
    await context.sync();
    return result;
  });
}

export function createExcelWorkbookAdapter(): ExcelWorkbookAdapter {
  return {
    runRead,
    runWrite,
  };
}
