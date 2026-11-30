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
import { isExcelApiSupported } from "@/excel/host/excel-host-support";
import type { ExcelWorkbookAdapter } from "@/excel/host/workbook-adapter";
import { createNewWorksheetStrategy } from "@/features/spreadsheet-apply/lib/new-worksheet-strategy";
import { createSelectedRangeStrategy } from "@/features/spreadsheet-apply/lib/selected-range-strategy";
import {
  createSpreadsheetApplyPipeline,
  createSpreadsheetApplyTargetRouter,
  type SpreadsheetApplyTargetRegistry,
} from "@/features/spreadsheet-apply/model/apply-pipeline";
import {
  EXCEL_READ_RANGE_TOOL,
  executeExcelReadRange,
  type ExcelReadRangeDependencies,
} from "@/features/read-range/lib/read-range";
import { SpreadsheetProposalCard } from "@/features/spreadsheet-apply/ui/SpreadsheetProposalCard";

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

const NEW_WORKSHEET_PRESENTATION = {
  buttonKey: "spreadsheetProposal.apply.button",
  preparingKey: "spreadsheetProposal.apply.applying",
  applyingKey: "spreadsheetProposal.apply.applying",
  confirmButtonKey: "spreadsheetProposal.apply.confirm",
  confirmTitleKey: "spreadsheetProposal.apply.confirmTitle",
  confirmDescriptionKey: "spreadsheetProposal.apply.confirmDescription",
  successKey: "spreadsheetProposal.apply.success",
  successValue: "worksheetName",
  confirmationDetail: "none",
  emphasis: "primary",
  testId: "excel-proposal-apply",
} as const;

const SELECTED_RANGE_PRESENTATION = {
  buttonKey: "spreadsheetProposal.insert.button",
  preparingKey: "spreadsheetProposal.insert.preparing",
  applyingKey: "spreadsheetProposal.insert.inserting",
  confirmButtonKey: "spreadsheetProposal.insert.confirm",
  confirmTitleKey: "spreadsheetProposal.insert.confirmTitle",
  confirmDescriptionKey: "spreadsheetProposal.insert.confirmDescription",
  successKey: "spreadsheetProposal.insert.success",
  successValue: "address",
  confirmationDetail: "address",
  emphasis: "secondary",
  testId: "excel-proposal-insert-selection",
} as const;

function createSpreadsheetApplyTargetRegistry(
  adapter: ExcelWorkbookAdapter,
): SpreadsheetApplyTargetRegistry {
  return {
    new_worksheet: {
      kind: "new_worksheet",
      strategy: createNewWorksheetStrategy(adapter),
      presentation: NEW_WORKSHEET_PRESENTATION,
    },
    selected_range: {
      kind: "selected_range",
      strategy: createSelectedRangeStrategy(adapter, isExcelApiSupported),
      presentation: SELECTED_RANGE_PRESENTATION,
    },
  };
}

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
  const targetRegistry = createSpreadsheetApplyTargetRegistry(adapter);
  const applyPipeline = createSpreadsheetApplyPipeline(
    createSpreadsheetApplyTargetRouter(targetRegistry),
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
        targetRegistry,
      }),
  };
  return createToolCardRegistry({ create_spreadsheet: spreadsheetProposal });
}
