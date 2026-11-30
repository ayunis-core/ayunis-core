import { createElement } from "react";
import {
  createClientToolRegistry,
  type ClientToolRegistration,
} from "@ayunis/chat/surface";
import {
  createToolCardRegistry,
  type ToolCardRegistration,
} from "@ayunis/chat/tool-cards";
import type { ClientToolDispatch } from "@ayunis/chat/runs";
import type { ExcelWorkbookAdapter } from "@/excel/host/workbook-adapter";
import { createNewWorksheetStrategy } from "@/features/spreadsheet-apply/lib/new-worksheet-strategy";
import { createSpreadsheetApplyPipeline } from "@/features/spreadsheet-apply/model/apply-pipeline";
import {
  EXCEL_READ_RANGE_TOOL,
  executeExcelReadRange,
  type ExcelReadRangeDependencies,
} from "@/features/read-range/lib/read-range";
import { SpreadsheetProposalCard } from "@/features/spreadsheet-proposal/ui/SpreadsheetProposalCard";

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

export function createExcelToolCards(adapter: ExcelWorkbookAdapter) {
  const applyPipeline = createSpreadsheetApplyPipeline(
    createNewWorksheetStrategy(adapter),
  );
  const spreadsheetProposal: ToolCardRegistration = {
    createsArtifact: true,
    action: {
      labelKey: "chat.timeline.actions.create_spreadsheet",
      targetParams: ["title"],
    },
    render: (props) =>
      createElement(SpreadsheetProposalCard, {
        ...props,
        applyPipeline,
      }),
  };
  return createToolCardRegistry({ create_spreadsheet: spreadsheetProposal });
}
