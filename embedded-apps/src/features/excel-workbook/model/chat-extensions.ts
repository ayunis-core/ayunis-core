import { createElement } from 'react';
import {
  createClientToolRegistry,
  type ClientToolRegistration,
} from '@/shared/model/client-tools';
import {
  createToolCardRegistry,
  type ToolCardRegistration,
} from '@/shared/lib/tool-cards';
import type { ClientToolDispatch } from '@/shared/lib/runs';
import { isExcelApiSupported } from '@/features/excel-workbook/host/excel-host-support';
import type { ExcelWorkbookAdapter } from '@/features/excel-workbook/host/workbook-adapter';
import { createNewWorksheetStrategy } from '@/features/excel-workbook/tools/spreadsheet-apply/lib/new-worksheet-strategy';
import { createSelectedRangeStrategy } from '@/features/excel-workbook/tools/spreadsheet-apply/lib/selected-range-strategy';
import { createSourceRangeStrategy } from '@/features/excel-workbook/tools/spreadsheet-apply/lib/source-range-strategy';
import {
  createSpreadsheetApplyPipeline,
  createSpreadsheetApplyTargetRouter,
  type SpreadsheetApplyTargetRegistry,
} from '@/features/excel-workbook/tools/spreadsheet-apply/model/apply-pipeline';
import {
  EXCEL_READ_RANGE_TOOL,
  executeExcelReadRange,
  type ExcelReadRangeDependencies,
} from '@/features/excel-workbook/tools/read-range/lib/read-range';
import { SpreadsheetProposalCard } from '@/features/excel-workbook/tools/spreadsheet-apply/ui/SpreadsheetProposalCard';
import { createWorksheetDeletions } from '@/features/excel-workbook/tools/worksheet-edit/lib/worksheet-deletions';
import { createWorksheetDeleter } from '@/features/excel-workbook/tools/worksheet-edit/lib/worksheet-deleter';
import { createWorksheetEditor } from '@/features/excel-workbook/tools/worksheet-edit/lib/worksheet-editor';
import {
  EXCEL_DELETE_WORKSHEET_TOOL,
  EXCEL_EDIT_WORKSHEET_TOOL,
} from '@/features/excel-workbook/tools/worksheet-edit/model/worksheet-edit';
import { WorksheetDeleteCard } from '@/features/excel-workbook/tools/worksheet-edit/ui/WorksheetDeleteCard';
import { WorksheetEditCard } from '@/features/excel-workbook/tools/worksheet-edit/ui/WorksheetEditCard';
import type { WorkbookSourceSnapshotRegistry } from '@/features/excel-workbook/shared/model/workbook-source-snapshot';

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
  buttonKey: 'spreadsheetProposal.apply.button',
  preparingKey: 'spreadsheetProposal.apply.applying',
  applyingKey: 'spreadsheetProposal.apply.applying',
  confirmButtonKey: 'spreadsheetProposal.apply.confirm',
  confirmTitleKey: 'spreadsheetProposal.apply.confirmTitle',
  confirmDescriptionKey: 'spreadsheetProposal.apply.confirmDescription',
  successKey: 'spreadsheetProposal.apply.success',
  successValue: 'worksheetName',
  confirmationDetail: 'none',
  emphasis: 'primary',
  testId: 'excel-proposal-apply',
} as const;

const SELECTED_RANGE_PRESENTATION = {
  buttonKey: 'spreadsheetProposal.insert.button',
  preparingKey: 'spreadsheetProposal.insert.preparing',
  applyingKey: 'spreadsheetProposal.insert.inserting',
  confirmButtonKey: 'spreadsheetProposal.insert.confirm',
  confirmTitleKey: 'spreadsheetProposal.insert.confirmTitle',
  confirmDescriptionKey: 'spreadsheetProposal.insert.confirmDescription',
  successKey: 'spreadsheetProposal.insert.success',
  successValue: 'address',
  confirmationDetail: 'address',
  emphasis: 'secondary',
  testId: 'excel-proposal-insert-selection',
} as const;

const SOURCE_RANGE_PRESENTATION = {
  buttonKey: 'spreadsheetProposal.transform.button',
  preparingKey: 'spreadsheetProposal.transform.preparing',
  applyingKey: 'spreadsheetProposal.transform.applying',
  confirmButtonKey: 'spreadsheetProposal.transform.confirm',
  confirmTitleKey: 'spreadsheetProposal.transform.confirmTitle',
  confirmDescriptionKey: 'spreadsheetProposal.transform.confirmDescription',
  successKey: 'spreadsheetProposal.transform.success',
  successValue: 'address',
  confirmationDetail: 'address',
  emphasis: 'secondary',
  testId: 'excel-proposal-transform-source',
  errorKeys: {
    target_changed: 'spreadsheetProposal.transform.error.changed',
    target_occupied: 'spreadsheetProposal.transform.error.expansionOccupied',
    target_unsafe: 'spreadsheetProposal.transform.error.unsafe',
    target_unavailable: 'spreadsheetProposal.transform.error.unavailable',
    target_unsupported: 'spreadsheetProposal.transform.error.unsupported',
  },
} as const;

function createSpreadsheetApplyTargetRegistry(
  adapter: ExcelWorkbookAdapter,
  snapshots: WorkbookSourceSnapshotRegistry,
): SpreadsheetApplyTargetRegistry {
  return {
    new_worksheet: {
      kind: 'new_worksheet',
      strategy: createNewWorksheetStrategy(adapter),
      presentation: NEW_WORKSHEET_PRESENTATION,
    },
    selected_range: {
      kind: 'selected_range',
      strategy: createSelectedRangeStrategy(adapter, isExcelApiSupported),
      presentation: SELECTED_RANGE_PRESENTATION,
    },
    source_range: {
      kind: 'source_range',
      strategy: createSourceRangeStrategy(
        adapter,
        snapshots,
        isExcelApiSupported,
      ),
      presentation: SOURCE_RANGE_PRESENTATION,
    },
  };
}

export function createExcelClientTools(
  adapter: ExcelWorkbookAdapter,
  snapshots: WorkbookSourceSnapshotRegistry,
): ClientToolDispatch<ExcelReadRangeDependencies, string> {
  return {
    registry: clientToolRegistry,
    contextKey: adapter,
    expectsResult: ({ name }) => name === EXCEL_READ_RANGE_TOOL,
    invoke: (execute, call, signal) =>
      execute(call, { adapter, signal, snapshots }),
  };
}

export function createExcelToolCards(
  adapter: ExcelWorkbookAdapter,
  snapshots: WorkbookSourceSnapshotRegistry,
) {
  const targetRegistry = createSpreadsheetApplyTargetRegistry(
    adapter,
    snapshots,
  );
  const applyPipeline = createSpreadsheetApplyPipeline(
    createSpreadsheetApplyTargetRouter(targetRegistry),
  );
  const spreadsheetProposal: ToolCardRegistration = {
    createsArtifact: true,
    action: {
      labelKey: 'chat.timeline.actions.create_spreadsheet',
      targetParams: ['title'],
    },
    render: (props) =>
      createElement(SpreadsheetProposalCard, {
        ...props,
        applyPipeline,
        targetRegistry,
      }),
  };
  const deletions = createWorksheetDeletions();
  const editor = createWorksheetEditor(adapter, isExcelApiSupported, deletions);
  const worksheetEdit: ToolCardRegistration = {
    render: (props) => createElement(WorksheetEditCard, { ...props, editor }),
  };
  const deleter = createWorksheetDeleter(
    adapter,
    isExcelApiSupported,
    deletions,
  );
  const worksheetDelete: ToolCardRegistration = {
    render: (props) =>
      createElement(WorksheetDeleteCard, { ...props, deleter }),
  };
  return createToolCardRegistry({
    create_spreadsheet: spreadsheetProposal,
    [EXCEL_EDIT_WORKSHEET_TOOL]: worksheetEdit,
    [EXCEL_DELETE_WORKSHEET_TOOL]: worksheetDelete,
  });
}
