import {
  cleanup,
  fireEvent,
  render,
  waitFor,
  within,
} from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { useArtifactsControllerFindOne } from '@/shared/api/endpoints';
import type { SpreadsheetGrid } from '@ayunis/spreadsheet-format';
import type { ArtifactResponseDto } from '@/shared/api/schemas';
import type {
  SpreadsheetApplyPipeline,
  SpreadsheetApplyTargetPresentation,
  SpreadsheetApplyTargetRegistry,
} from '@/features/excel-workbook/tools/spreadsheet-apply/model/apply-pipeline';
import { SpreadsheetProposalCard } from '@/features/excel-workbook/tools/spreadsheet-apply/ui/SpreadsheetProposalCard';
import { createExcelSpreadsheetProposal } from '@/features/excel-workbook/tools/spreadsheet-proposal/model/spreadsheet-proposal';

vi.mock('@/shared/api/endpoints', () => ({
  useArtifactsControllerFindOne: vi.fn(),
}));

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

const basePresentation: SpreadsheetApplyTargetPresentation = {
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
};

function targetRegistry(): SpreadsheetApplyTargetRegistry {
  return {
    new_worksheet: {
      kind: 'new_worksheet',
      strategy: {
        isAvailable: () => true,
        prepare: vi.fn().mockResolvedValue({
          ok: true,
          target: { kind: 'new_worksheet' },
        }),
        apply: vi.fn(),
      },
      presentation: basePresentation,
    },
    selected_range: {
      kind: 'selected_range',
      strategy: {
        isAvailable: () => true,
        prepare: vi.fn(),
        apply: vi.fn(),
      },
      presentation: {
        ...basePresentation,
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
      },
    },
    source_range: {
      kind: 'source_range',
      strategy: {
        isAvailable: (proposal) => Boolean(proposal.sourceSnapshotId),
        prepare: vi.fn().mockResolvedValue({
          ok: false,
          code: 'source_unavailable',
        }),
        apply: vi.fn(),
      },
      presentation: {
        ...basePresentation,
        buttonKey: 'spreadsheetProposal.transform.button',
        preparingKey: 'spreadsheetProposal.transform.preparing',
        applyingKey: 'spreadsheetProposal.transform.applying',
        confirmButtonKey: 'spreadsheetProposal.transform.confirm',
        confirmTitleKey: 'spreadsheetProposal.transform.confirmTitle',
        confirmDescriptionKey:
          'spreadsheetProposal.transform.confirmDescription',
        successKey: 'spreadsheetProposal.transform.success',
        successValue: 'address',
        confirmationDetail: 'address',
        emphasis: 'secondary',
        testId: 'excel-proposal-transform-source',
      },
    },
  };
}

describe('SpreadsheetProposalCard', () => {
  it('hides source transformation when the proposal has no source snapshot', () => {
    const fixture = readyFixture();
    const view = renderCard(fixture);

    expect(view.queryByTestId('excel-proposal-transform-source')).toBeNull();
  });

  it('does not preview an older spreadsheet when the result has no artifact ID', () => {
    const artifact = {
      id: '8fd8f6d3-49c1-46bf-8ca9-3573e098c39e',
      type: 'spreadsheet',
      title: 'Department overview',
      createdAt: '2026-11-29T10:00:00.000Z',
    };
    vi.mocked(useArtifactsControllerFindOne).mockReturnValue({
      data: artifact,
      isError: false,
      isPending: true,
    } as unknown as ReturnType<typeof useArtifactsControllerFindOne>);
    const applyPipeline = { apply: vi.fn() } as SpreadsheetApplyPipeline;
    const registry = targetRegistry();

    const { container } = render(
      <SpreadsheetProposalCard
        applyPipeline={applyPipeline}
        targetRegistry={registry}
        index={0}
        isStreaming={false}
        result="Failed to execute create_spreadsheet tool"
        threadId="thread-1"
        toolUse={{
          type: 'tool_use',
          id: 'call-2',
          name: 'create_spreadsheet',
          params: { title: artifact.title },
        }}
      />,
    );

    expect(
      container.querySelector('[data-testid="excel-proposal-status"]'),
    ).not.toBeNull();
    expect(
      container.querySelector('[data-testid="excel-spreadsheet-proposal"]'),
    ).toBeNull();
    expect(useArtifactsControllerFindOne).toHaveBeenCalledWith('', {
      query: { enabled: false, retry: false },
    });
  });

  it('requires confirmation and cancelling performs no write', async () => {
    const fixture = readyFixture();
    const view = renderCard(fixture);

    fireEvent.click(view.getByTestId('excel-proposal-apply'));

    await waitFor(() =>
      expect(view.getByTestId('excel-proposal-confirmation')).toBeTruthy(),
    );
    expect(view.queryByRole('alertdialog')).toBeNull();
    expect(fixture.applyPipeline.apply).not.toHaveBeenCalled();
    fireEvent.click(view.getByTestId('excel-proposal-cancel'));
    expect(fixture.applyPipeline.apply).not.toHaveBeenCalled();
    expect(view.queryByTestId('excel-proposal-confirmation')).toBeNull();
    expect(view.getByTestId('excel-proposal-apply')).toBeTruthy();
  });

  it('previews the exact selected target before confirmation', async () => {
    const fixture = readyFixture();
    const target = {
      kind: 'selected_range' as const,
      worksheetName: 'Sheet1',
      address: 'Sheet1!D4:E5',
      anchorAddress: 'Sheet1!D4',
      rowIndex: 3,
      columnIndex: 3,
      rowCount: 2,
      columnCount: 2,
    };
    vi.mocked(fixture.selectedRangeStrategy.prepare).mockResolvedValue({
      ok: true,
      target,
    });
    vi.mocked(fixture.applyPipeline.apply).mockResolvedValue({
      ok: true,
      worksheetName: 'Sheet1',
      address: target.address,
    });
    const view = renderCard(fixture);

    fireEvent.click(view.getByTestId('excel-proposal-insert-selection'));

    await waitFor(() =>
      expect(view.getByTestId('excel-proposal-target').textContent).toBe(
        target.address,
      ),
    );
    expect(fixture.applyPipeline.apply).not.toHaveBeenCalled();
    fireEvent.click(view.getByTestId('excel-proposal-confirm'));
    await waitFor(() =>
      expect(fixture.applyPipeline.apply).toHaveBeenCalledOnce(),
    );
    expect(fixture.applyPipeline.apply).toHaveBeenCalledWith(
      fixture.proposal,
      target,
      expect.any(Function),
    );
  });

  it('shows proposed values in the ninth column before applying the source change', async () => {
    const sourceColumns = Array.from(
      { length: 8 },
      (_, index) => `Field ${index + 1}`,
    );
    const fixture = readyFixture({
      columns: [...sourceColumns, 'Escalation'],
      rows: Array.from({ length: 6 }, (_, index) => [
        ...sourceColumns.map(() => 'Existing'),
        index === 0 ? '=B9>10' : `Status ${index + 1}`,
      ]),
    });
    const target = {
      kind: 'source_range' as const,
      sourceSnapshotId: 'snapshot-1',
      worksheetName: 'Overview',
      sourceAddress: 'Overview!B8:I14',
      address: 'Overview!B8:J14',
      rowIndex: 7,
      columnIndex: 1,
      rowCount: 7,
      columnCount: 9,
      changes: [{ columnIndex: 8, rowOffsets: [0, 1, 2, 3, 4, 5, 6] }],
    };
    vi.mocked(fixture.sourceRangeStrategy.prepare).mockResolvedValue({
      ok: true,
      target,
    });
    vi.mocked(fixture.applyPipeline.apply).mockResolvedValue({
      ok: true,
      worksheetName: 'Overview',
      address: target.address,
    });
    const view = renderCard(fixture, 'snapshot-1');

    fireEvent.click(view.getByTestId('excel-proposal-transform-source'));

    const confirmation = within(
      await view.findByTestId('excel-proposal-confirmation'),
    );
    expect(confirmation.getByText('Overview!B8:J14')).toBeTruthy();
    expect(confirmation.getByText('=B9>10')).toBeTruthy();
    expect(view.queryByText('Existing')).toBeNull();
    expect(confirmation.queryByText('Status 6')).toBeNull();
    fireEvent.click(confirmation.getByTestId('excel-source-preview-next'));
    expect(confirmation.getByText('Status 6')).toBeTruthy();
    expect(confirmation.getByText('J14')).toBeTruthy();
    expect(fixture.applyPipeline.apply).not.toHaveBeenCalled();
    fireEvent.click(view.getByTestId('excel-proposal-confirm'));
    await waitFor(() =>
      expect(fixture.applyPipeline.apply).toHaveBeenCalledOnce(),
    );
    expect(fixture.applyPipeline.apply).toHaveBeenCalledWith(
      expect.objectContaining({ sourceSnapshotId: 'snapshot-1' }),
      target,
      expect.any(Function),
    );
  });

  it('distinguishes duplicate column labels and previews cleared cells', async () => {
    const fixture = readyFixture({
      columns: ['Status', 'Status'],
      rows: [[true, null]],
    });
    vi.mocked(fixture.sourceRangeStrategy.prepare).mockResolvedValue({
      ok: true,
      target: {
        kind: 'source_range',
        sourceSnapshotId: 'snapshot-1',
        worksheetName: 'Overview',
        sourceAddress: 'Overview!B8:C9',
        address: 'Overview!B8:C9',
        rowIndex: 7,
        columnIndex: 1,
        rowCount: 2,
        columnCount: 2,
        changes: [
          { columnIndex: 0, rowOffsets: [1] },
          { columnIndex: 1, rowOffsets: [1] },
        ],
      },
    });
    const view = renderCard(fixture, 'snapshot-1');
    fireEvent.click(view.getByTestId('excel-proposal-transform-source'));
    const confirmation = within(
      await view.findByTestId('excel-proposal-confirmation'),
    );
    expect(confirmation.getByText('B9')).toBeTruthy();
    expect(confirmation.getByText('TRUE')).toBeTruthy();

    fireEvent.change(confirmation.getByRole('combobox'), {
      target: { value: '1' },
    });

    expect(
      confirmation.getByRole('option', { name: 'C · Status' }),
    ).toBeTruthy();
    expect(confirmation.getByText('C9')).toBeTruthy();
    expect(
      confirmation.getByText('spreadsheetProposal.transform.preview.blank'),
    ).toBeTruthy();
    expect(confirmation.queryByText('B9')).toBeNull();
    fireEvent.click(confirmation.getByTestId('excel-proposal-cancel'));
    expect(view.queryByTestId('excel-proposal-confirmation')).toBeNull();
    expect(fixture.applyPipeline.apply).not.toHaveBeenCalled();
  });

  it('shows an actionable target error without opening confirmation', async () => {
    const fixture = readyFixture();
    vi.mocked(fixture.selectedRangeStrategy.prepare).mockResolvedValue({
      ok: false,
      code: 'target_occupied',
    });
    const view = renderCard(fixture);

    fireEvent.click(view.getByTestId('excel-proposal-insert-selection'));

    await waitFor(() =>
      expect(view.getByTestId('excel-proposal-result')).toBeTruthy(),
    );
    expect(view.queryByTestId('excel-proposal-confirmation')).toBeNull();
    expect(fixture.applyPipeline.apply).not.toHaveBeenCalled();
  });

  it('clears an old target error when a new confirmation opens', async () => {
    const fixture = readyFixture();
    vi.mocked(fixture.selectedRangeStrategy.prepare).mockResolvedValue({
      ok: false,
      code: 'target_occupied',
    });
    const view = renderCard(fixture);
    fireEvent.click(view.getByTestId('excel-proposal-insert-selection'));
    await waitFor(() =>
      expect(view.getByTestId('excel-proposal-result')).toBeTruthy(),
    );

    fireEvent.click(view.getByTestId('excel-proposal-apply'));
    await waitFor(() =>
      expect(view.getByTestId('excel-proposal-confirmation')).toBeTruthy(),
    );
    expect(view.queryByTestId('excel-proposal-result')).toBeNull();
  });

  it('revalidates on confirmation and reports the created worksheet', async () => {
    const fixture = readyFixture();
    vi.mocked(fixture.applyPipeline.apply).mockImplementation(
      async (approved, _target, revalidate) => {
        const current = await revalidate();
        expect(current).toEqual({ ok: true, proposal: approved });
        return { ok: true, worksheetName: 'Plan (2)', address: 'A1:B2' };
      },
    );
    const view = renderCard(fixture);

    fireEvent.click(view.getByTestId('excel-proposal-apply'));
    await waitFor(() =>
      expect(view.getByTestId('excel-proposal-confirm')).toBeTruthy(),
    );
    fireEvent.click(view.getByTestId('excel-proposal-confirm'));

    await waitFor(() => {
      expect(view.getByTestId('excel-proposal-result').textContent).toContain(
        'Plan (2)',
      );
    });
    expect(fixture.refetch).toHaveBeenCalledOnce();
    expect(fixture.applyPipeline.apply).toHaveBeenCalledOnce();
  });

  it('rejects cached proposal data when the verification request fails', async () => {
    const fixture = readyFixture();
    fixture.refetch.mockResolvedValue({
      data: fixture.artifact,
      isError: true,
    });
    vi.mocked(fixture.applyPipeline.apply).mockImplementation(
      async (_approved, _target, revalidate) => {
        expect(await revalidate()).toEqual({
          ok: false,
          reason: 'artifact_unavailable',
        });
        return { ok: false, code: 'proposal_unavailable' };
      },
    );
    const view = renderCard(fixture);

    fireEvent.click(view.getByTestId('excel-proposal-apply'));
    await waitFor(() =>
      expect(view.getByTestId('excel-proposal-confirm')).toBeTruthy(),
    );
    fireEvent.click(view.getByTestId('excel-proposal-confirm'));

    await waitFor(() =>
      expect(view.getByTestId('excel-proposal-result')).toBeTruthy(),
    );
    fixture.queryResult.isError = true;
    view.rerender(card(fixture));
    expect(view.getByTestId('excel-spreadsheet-proposal')).toBeTruthy();
    expect(view.getByTestId('excel-proposal-result')).toBeTruthy();
  });

  it('applies the version that was visible when confirmation opened', async () => {
    const fixture = readyFixture();
    const view = renderCard(fixture);
    fireEvent.click(view.getByTestId('excel-proposal-apply'));
    await waitFor(() =>
      expect(view.getByTestId('excel-proposal-confirm')).toBeTruthy(),
    );
    fixture.queryResult.data = artifact(3);
    view.rerender(card(fixture));

    fireEvent.click(view.getByTestId('excel-proposal-confirm'));

    await waitFor(() =>
      expect(fixture.applyPipeline.apply).toHaveBeenCalledOnce(),
    );
    expect(fixture.applyPipeline.apply).toHaveBeenCalledWith(
      fixture.proposal,
      { kind: 'new_worksheet' },
      expect.any(Function),
    );
  });

  it('prevents a second Apply while the first workbook write is pending', async () => {
    const fixture = readyFixture();
    let finishApply: (() => void) | undefined;
    vi.mocked(fixture.applyPipeline.apply).mockReturnValue(
      new Promise((resolve) => {
        finishApply = () =>
          resolve({ ok: true, worksheetName: 'Plan', address: 'A1:B2' });
      }),
    );
    const view = renderCard(fixture);

    fireEvent.click(view.getByTestId('excel-proposal-apply'));
    await waitFor(() =>
      expect(view.getByTestId('excel-proposal-confirm')).toBeTruthy(),
    );
    const confirm = view.getByTestId('excel-proposal-confirm');
    fireEvent.click(confirm);
    fireEvent.click(confirm);

    expect(fixture.applyPipeline.apply).toHaveBeenCalledOnce();
    await waitFor(() =>
      expect(
        (view.getByTestId('excel-proposal-apply') as HTMLButtonElement)
          .disabled,
      ).toBe(true),
    );
    finishApply?.();
    await waitFor(() =>
      expect(
        (view.getByTestId('excel-proposal-apply') as HTMLButtonElement)
          .disabled,
      ).toBe(false),
    );
  });
});

function readyFixture(content?: SpreadsheetGrid) {
  const currentArtifact = artifact(2, content);
  const proposalResult = createExcelSpreadsheetProposal(
    currentArtifact,
    'thread-1',
  );
  if (!proposalResult.ok) throw new Error('Expected a valid proposal fixture');
  const proposal = proposalResult.proposal;
  const refetch = vi.fn().mockResolvedValue({ data: currentArtifact });
  const queryResult = {
    data: currentArtifact,
    isError: false,
    isPending: false,
    refetch,
  };
  vi.mocked(useArtifactsControllerFindOne).mockReturnValue(
    queryResult as unknown as ReturnType<typeof useArtifactsControllerFindOne>,
  );
  const applyPipeline = {
    apply: vi.fn(),
  } as unknown as SpreadsheetApplyPipeline;
  const registry = targetRegistry();
  return {
    applyPipeline,
    artifact: currentArtifact,
    proposal,
    queryResult,
    refetch,
    targetRegistry: registry,
    selectedRangeStrategy: registry.selected_range.strategy,
    sourceRangeStrategy: registry.source_range.strategy,
  };
}

function artifact(
  version: number,
  grid: SpreadsheetGrid = {
    columns: ['Name', 'Total'],
    rows: [['Ayunis', version]],
  },
): ArtifactResponseDto {
  const content = JSON.stringify({ format: 'spreadsheet-v1', ...grid });
  return {
    id: '8fd8f6d3-49c1-46bf-8ca9-3573e098c39e',
    type: 'spreadsheet',
    threadId: 'thread-1',
    userId: 'user-1',
    title: 'Plan',
    currentVersionNumber: version,
    versions: [
      {
        id: `version-${version}`,
        artifactId: '8fd8f6d3-49c1-46bf-8ca9-3573e098c39e',
        versionNumber: version,
        content,
        authorType: 'ASSISTANT',
        createdAt: '2026-11-29T10:00:00.000Z',
      },
    ],
    createdAt: '2026-11-29T10:00:00.000Z',
    updatedAt: '2026-11-29T10:00:00.000Z',
  };
}

function renderCard(
  fixture: ReturnType<typeof readyFixture>,
  sourceSnapshotId?: string,
) {
  return render(card(fixture, sourceSnapshotId));
}

function card(
  fixture: ReturnType<typeof readyFixture>,
  sourceSnapshotId?: string,
) {
  return (
    <SpreadsheetProposalCard
      applyPipeline={fixture.applyPipeline}
      targetRegistry={fixture.targetRegistry}
      index={0}
      isStreaming={false}
      result="Spreadsheet created. Artifact ID: 8fd8f6d3-49c1-46bf-8ca9-3573e098c39e"
      threadId="thread-1"
      toolUse={{
        type: 'tool_use',
        id: 'call-1',
        name: 'create_spreadsheet',
        params: {
          title: 'Plan',
          ...(sourceSnapshotId && { source_snapshot_id: sourceSnapshotId }),
        },
      }}
    />
  );
}
