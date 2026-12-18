import { describe, expect, it, vi } from 'vitest';
import type { ClientToolExecutor } from '@/shared/model/client-tools';
import type { ExcelWorkbookAdapter } from '@/features/excel-workbook/host/workbook-adapter';
import {
  createExcelClientTools,
  createExcelToolCards,
} from '@/features/excel-workbook/model/chat-extensions';
import {
  EXCEL_READ_RANGE_TOOL,
  type ExcelReadRangeDependencies,
} from '@/features/excel-workbook/tools/read-range/lib/read-range';
import {
  EXCEL_DELETE_WORKSHEET_TOOL,
  EXCEL_EDIT_WORKSHEET_TOOL,
} from '@/features/excel-workbook/tools/worksheet-edit/model/worksheet-edit';
import { createWorkbookSourceSnapshotRegistry } from '@/features/excel-workbook/shared/model/workbook-source-snapshot';

describe('createExcelClientTools', () => {
  it('registers one result-bearing tool scoped to this workbook pane', async () => {
    const adapter = {
      runRead: vi.fn().mockResolvedValue('range result'),
      runWrite: vi.fn(),
    } as unknown as ExcelWorkbookAdapter;
    const dispatch = createExcelClientTools(
      adapter,
      createWorkbookSourceSnapshotRegistry(),
    );
    const registration = dispatch.registry.get(EXCEL_READ_RANGE_TOOL);
    const call = {
      id: 'call-1',
      name: EXCEL_READ_RANGE_TOOL,
      params: { target: 'selection' },
    };
    const signal = new AbortController().signal;

    expect([...dispatch.registry.keys()]).toEqual([EXCEL_READ_RANGE_TOOL]);
    expect(dispatch.expectsResult?.(call)).toBe(true);
    expect(dispatch.contextKey).toBe(adapter);
    expect(dispatch.resumeOnOpen).toBeUndefined();
    expect(registration?.execute).toBeDefined();
    await expect(
      dispatch.invoke(
        registration?.execute as ClientToolExecutor<
          ExcelReadRangeDependencies,
          string
        >,
        call,
        signal,
      ),
    ).resolves.toBe('range result');
  });
});

describe('createExcelToolCards', () => {
  it('registers the spreadsheet proposal as the only artifact card and worksheet edits and deletions as confirmation cards', () => {
    const adapter = {
      runRead: vi.fn(),
      runWrite: vi.fn(),
    } as unknown as ExcelWorkbookAdapter;
    const cards = createExcelToolCards(
      adapter,
      createWorkbookSourceSnapshotRegistry(),
    );

    expect([...cards.keys()]).toEqual([
      'create_spreadsheet',
      EXCEL_EDIT_WORKSHEET_TOOL,
      EXCEL_DELETE_WORKSHEET_TOOL,
    ]);
    expect(
      cards.get(EXCEL_EDIT_WORKSHEET_TOOL)?.createsArtifact,
    ).toBeUndefined();
    expect(cards.get('create_spreadsheet')).toMatchObject({
      createsArtifact: true,
      action: {
        labelKey: 'chat.timeline.actions.create_spreadsheet',
        targetParams: ['title'],
      },
    });
    expect(cards.get('create_spreadsheet')?.render).toBeTypeOf('function');
  });
});
