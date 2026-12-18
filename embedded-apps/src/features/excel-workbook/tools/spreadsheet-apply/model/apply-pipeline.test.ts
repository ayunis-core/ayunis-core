import { describe, expect, it, vi } from 'vitest';
import {
  createSpreadsheetApplyPipeline,
  createSpreadsheetApplyTargetRouter,
  type SelectedRangeTarget,
  type SourceRangeTarget,
  type SpreadsheetApplyTarget,
  type SpreadsheetApplyTargetPresentation,
  type SpreadsheetApplyTargetRegistry,
  type SpreadsheetApplyTargetStrategy,
} from '@/features/excel-workbook/tools/spreadsheet-apply/model/apply-pipeline';
import type { ExcelSpreadsheetProposal } from '@/features/excel-workbook/tools/spreadsheet-proposal/model/spreadsheet-proposal';

function proposal(version = 2): ExcelSpreadsheetProposal {
  return {
    artifactId: '8fd8f6d3-49c1-46bf-8ca9-3573e098c39e',
    version,
    title: 'Department overview',
    shape: { dataRows: 1, columns: 1 },
    hasFormulas: false,
    content: { columns: ['Name'], rows: [['Ayunis']] },
    preview: {
      columns: ['Name'],
      rows: [['Ayunis']],
      hiddenRows: 0,
      hiddenColumns: 0,
    },
  };
}

const presentation: SpreadsheetApplyTargetPresentation = {
  buttonKey: 'button',
  preparingKey: 'preparing',
  applyingKey: 'applying',
  confirmButtonKey: 'confirm',
  confirmTitleKey: 'confirmTitle',
  confirmDescriptionKey: 'confirmDescription',
  successKey: 'success',
  successValue: 'worksheetName',
  confirmationDetail: 'none',
  emphasis: 'primary',
  testId: 'target',
};

function strategy<Target extends SpreadsheetApplyTarget>(
  target: Target,
): SpreadsheetApplyTargetStrategy<Target> {
  return {
    isAvailable: () => true,
    prepare: vi.fn().mockResolvedValue({ ok: true, target }),
    apply: vi.fn().mockResolvedValue({
      ok: true,
      worksheetName: 'Department overview',
      address: 'A1:A2',
    }),
  };
}

function registry(
  newWorksheet: SpreadsheetApplyTargetStrategy<{ kind: 'new_worksheet' }>,
  selectedRange: SpreadsheetApplyTargetStrategy<SelectedRangeTarget>,
  sourceRange?: SpreadsheetApplyTargetStrategy<SourceRangeTarget>,
): SpreadsheetApplyTargetRegistry {
  const sourceTarget: SourceRangeTarget = {
    kind: 'source_range',
    sourceSnapshotId: 'snapshot-1',
    worksheetName: 'Sheet1',
    sourceAddress: 'Sheet1!A1:A2',
    address: 'Sheet1!A1:B2',
    rowIndex: 0,
    columnIndex: 0,
    rowCount: 2,
    columnCount: 2,
    changes: [{ columnIndex: 1, rowOffsets: [0, 1] }],
  };
  return {
    new_worksheet: {
      kind: 'new_worksheet',
      strategy: newWorksheet,
      presentation,
    },
    selected_range: {
      kind: 'selected_range',
      strategy: selectedRange,
      presentation: { ...presentation, successValue: 'address' },
    },
    source_range: {
      kind: 'source_range',
      strategy: sourceRange ?? strategy(sourceTarget),
      presentation: { ...presentation, successValue: 'address' },
    },
  };
}

describe('createSpreadsheetApplyPipeline', () => {
  it('revalidates the exact proposal version before delegating', async () => {
    const approved = proposal();
    const target = strategy({ kind: 'new_worksheet' });
    const result = await createSpreadsheetApplyPipeline(target).apply(
      approved,
      { kind: 'new_worksheet' },
      vi.fn().mockResolvedValue({ ok: true, proposal: approved }),
    );

    expect(result).toEqual({
      ok: true,
      worksheetName: 'Department overview',
      address: 'A1:A2',
    });
    expect(target.apply).toHaveBeenCalledOnce();
    expect(target.apply).toHaveBeenCalledWith(approved, {
      kind: 'new_worksheet',
    });
  });

  it('preserves the approved workbook target after artifact revalidation', async () => {
    const approved = proposal();
    const approvedTarget: SelectedRangeTarget = {
      kind: 'selected_range',
      worksheetName: 'Sheet1',
      address: 'Sheet1!D4:E5',
      anchorAddress: 'Sheet1!D4',
      rowIndex: 3,
      columnIndex: 3,
      rowCount: 2,
      columnCount: 2,
    };
    const current = proposal();
    const target = strategy(approvedTarget);

    await createSpreadsheetApplyPipeline(target).apply(
      approved,
      approvedTarget,
      vi.fn().mockResolvedValue({ ok: true, proposal: current }),
    );

    expect(target.apply).toHaveBeenCalledWith(current, approvedTarget);
  });

  it('refuses a changed version before the target can write', async () => {
    const target = strategy({ kind: 'new_worksheet' });
    const result = await createSpreadsheetApplyPipeline(target).apply(
      proposal(2),
      { kind: 'new_worksheet' },
      vi.fn().mockResolvedValue({ ok: true, proposal: proposal(3) }),
    );

    expect(result).toEqual({ ok: false, code: 'proposal_changed' });
    expect(target.apply).not.toHaveBeenCalled();
  });

  it('maps an unexpected target failure to a workbook write error', async () => {
    const approved = proposal();
    const target = strategy({ kind: 'new_worksheet' });
    vi.mocked(target.apply).mockRejectedValue(new Error('Office unavailable'));

    await expect(
      createSpreadsheetApplyPipeline(target).apply(
        approved,
        { kind: 'new_worksheet' },
        vi.fn().mockResolvedValue({ ok: true, proposal: approved }),
      ),
    ).resolves.toEqual({ ok: false, code: 'write_failed' });
  });

  it.each([
    ['invalid current artifact', vi.fn().mockResolvedValue({ ok: false })],
    [
      'failed artifact request',
      vi.fn().mockRejectedValue(new Error('offline')),
    ],
  ])('reports %s without writing', async (_name, revalidate) => {
    const target = strategy({ kind: 'new_worksheet' });
    const result = await createSpreadsheetApplyPipeline(target).apply(
      proposal(),
      { kind: 'new_worksheet' },
      revalidate,
    );

    expect(result).toEqual({ ok: false, code: 'proposal_unavailable' });
    expect(target.apply).not.toHaveBeenCalled();
  });
});

describe('createSpreadsheetApplyTargetRouter', () => {
  it('delegates only to the strategy selected by the approved target', async () => {
    const selectedProposal = proposal();
    const selectedTarget: SelectedRangeTarget = {
      kind: 'selected_range',
      worksheetName: 'Sheet1',
      address: 'Sheet1!D4:D5',
      anchorAddress: 'Sheet1!D4',
      rowIndex: 3,
      columnIndex: 3,
      rowCount: 2,
      columnCount: 1,
    };
    const newWorksheet = strategy({ kind: 'new_worksheet' });
    const selectedRange = strategy(selectedTarget);
    const router = createSpreadsheetApplyTargetRouter(
      registry(newWorksheet, selectedRange),
    );

    await router.apply(selectedProposal, selectedTarget);

    expect(selectedRange.apply).toHaveBeenCalledWith(
      selectedProposal,
      selectedTarget,
    );
    expect(newWorksheet.apply).not.toHaveBeenCalled();
  });

  it('dispatches a source transformation only to its registered strategy', async () => {
    const sourceTarget: SourceRangeTarget = {
      kind: 'source_range',
      sourceSnapshotId: 'snapshot-1',
      worksheetName: 'Overview',
      sourceAddress: 'Overview!A1:B3',
      address: 'Overview!A1:C3',
      rowIndex: 0,
      columnIndex: 0,
      rowCount: 3,
      columnCount: 3,
      changes: [{ columnIndex: 2, rowOffsets: [0, 1, 2] }],
    };
    const newWorksheet = strategy({ kind: 'new_worksheet' });
    const selectedRange = strategy({
      kind: 'selected_range',
      worksheetName: 'Overview',
      address: 'Overview!D1:D2',
      anchorAddress: 'Overview!D1',
      rowIndex: 0,
      columnIndex: 3,
      rowCount: 2,
      columnCount: 1,
    });
    const sourceRange = strategy(sourceTarget);
    const router = createSpreadsheetApplyTargetRouter(
      registry(newWorksheet, selectedRange, sourceRange),
    );

    await router.apply(proposal(), sourceTarget);

    expect(sourceRange.apply).toHaveBeenCalledWith(proposal(), sourceTarget);
    expect(newWorksheet.apply).not.toHaveBeenCalled();
    expect(selectedRange.apply).not.toHaveBeenCalled();
  });
});
