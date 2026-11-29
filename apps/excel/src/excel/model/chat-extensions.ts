import {
  createClientToolRegistry,
  type ClientToolRegistration,
} from "@ayunis/chat/surface";
import { createToolCardRegistry } from "@ayunis/chat/tool-cards";
import type { ClientToolDispatch } from "@ayunis/chat/runs";
import type { ExcelWorkbookAdapter } from "@/excel/host/workbook-adapter";
import {
  EXCEL_READ_RANGE_TOOL,
  executeExcelReadRange,
  type ExcelReadRangeDependencies,
} from "@/features/read-range/lib/read-range";

const readRangeRegistration: ClientToolRegistration<
  ExcelReadRangeDependencies,
  string
> = {
  execute: ({ params }, dependencies) =>
    executeExcelReadRange(params, dependencies),
};

const clientToolRegistry = createClientToolRegistry<
  ExcelReadRangeDependencies,
  string
>({
  [EXCEL_READ_RANGE_TOOL]: readRangeRegistration,
});

export function createExcelClientTools(
  adapter: ExcelWorkbookAdapter,
): ClientToolDispatch<ExcelReadRangeDependencies, string> {
  return {
    registry: clientToolRegistry,
    contextKey: adapter,
    expectsResult: ({ name }) => name === EXCEL_READ_RANGE_TOOL,
    invoke: (execute, call, signal) => execute(call, { adapter, signal }),
  };
}

export const excelToolCards = createToolCardRegistry({});
