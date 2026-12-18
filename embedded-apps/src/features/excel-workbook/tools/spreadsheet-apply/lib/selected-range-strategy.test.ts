import { describe, expect, it, vi } from 'vitest';
import type { ExcelWorkbookAdapter } from '@/features/excel-workbook/host/workbook-adapter';
import { createSelectedRangeStrategy } from '@/features/excel-workbook/tools/spreadsheet-apply/lib/selected-range-strategy';
import type { SelectedRangeTarget } from '@/features/excel-workbook/tools/spreadsheet-apply/model/apply-pipeline';
import type { ExcelSpreadsheetProposal } from '@/features/excel-workbook/tools/spreadsheet-proposal/model/spreadsheet-proposal';

interface RangeFixture {
  address: string;
  rowCount: number;
  columnCount: number;
  rowIndex: number;
  columnIndex: number;
  values?: unknown[][];
  formulas: unknown[][];
  rowHidden: boolean | null;
  columnHidden: boolean | null;
  load: ReturnType<typeof vi.fn>;
  getMergedAreasOrNullObject: ReturnType<typeof vi.fn>;
  getTables: ReturnType<typeof vi.fn>;
  clear: ReturnType<typeof vi.fn>;
  select: ReturnType<typeof vi.fn>;
  format: { autofitColumns: ReturnType<typeof vi.fn> };
}

interface OfficeHarness {
  readonly adapter: ExcelWorkbookAdapter;
  readonly context: Excel.RequestContext;
  readonly selected: RangeFixture & { worksheet: WorksheetFixture };
  readonly target: RangeFixture;
  readonly worksheet: WorksheetFixture;
  readonly ranges: Map<string, RangeFixture>;
  readonly rangeFor: (
    row: number,
    column: number,
    rows: number,
    columns: number,
  ) => RangeFixture;
  readonly sync: ReturnType<typeof vi.fn>;
}

interface WorksheetFixture {
  name: string;
  load: ReturnType<typeof vi.fn>;
  getRange: ReturnType<typeof vi.fn>;
  getRangeByIndexes: ReturnType<typeof vi.fn>;
  protection: {
    protected: boolean;
    load: ReturnType<typeof vi.fn>;
  };
  tables: { add: ReturnType<typeof vi.fn> };
}

function rangeFixture(address: string): RangeFixture {
  return {
    address,
    rowCount: 1,
    columnCount: 1,
    rowIndex: 3,
    columnIndex: 3,
    values: [['']],
    formulas: [['']],
    rowHidden: false,
    columnHidden: false,
    load: vi.fn(),
    getMergedAreasOrNullObject: vi.fn().mockReturnValue({
      isNullObject: true,
      load: vi.fn(),
    }),
    getTables: vi.fn().mockReturnValue({ items: [], load: vi.fn() }),
    clear: vi.fn(),
    select: vi.fn(),
    format: { autofitColumns: vi.fn() },
  };
}

function officeHarness(): OfficeHarness {
  const ranges = new Map<string, RangeFixture>();
  const target = rangeFixture('Sheet1!D4:E5');
  target.rowCount = 2;
  target.columnCount = 2;
  target.formulas = [
    ['', ''],
    ['', ''],
  ];
  target.values = [
    ['', ''],
    ['', ''],
  ];
  const rangeFor = (
    row: number,
    column: number,
    rows: number,
    columns: number,
  ) => {
    const key = `${row}:${column}:${rows}:${columns}`;
    const existing = ranges.get(key);
    if (existing) return existing;
    const range =
      key === '3:3:2:2'
        ? target
        : rangeFixture(`range:${row}:${column}:${rows}:${columns}`);
    ranges.set(key, range);
    return range;
  };
  const worksheet: WorksheetFixture = {
    name: 'Sheet1',
    load: vi.fn(),
    getRange: vi.fn((address: string) => {
      const byAddress: Record<string, [number, number, number, number]> = {
        'D4:E4': [3, 3, 1, 2],
        'D5:E5': [4, 3, 1, 2],
      };
      const coordinates = byAddress[address];
      if (!coordinates) throw new Error(`Unexpected range: ${address}`);
      return rangeFor(...coordinates);
    }),
    getRangeByIndexes: vi.fn(rangeFor),
    protection: { protected: false, load: vi.fn() },
    tables: { add: vi.fn().mockReturnValue({ delete: vi.fn() }) },
  };
  const selected = Object.assign(rangeFixture('Sheet1!D4'), { worksheet });
  const sync = vi.fn().mockResolvedValue(undefined);
  const context = {
    workbook: { getSelectedRange: vi.fn().mockReturnValue(selected) },
    sync,
  } as unknown as Excel.RequestContext;
  const adapter: ExcelWorkbookAdapter = {
    runRead: vi.fn(async (operation) => {
      const loaded = await operation.loadMetadata(context);
      await sync();
      await operation.validateMetadata(loaded);
      await operation.loadData(loaded);
      await sync();
      return operation.project(loaded);
    }),
    runWrite: vi.fn(async (operation) => operation(context)),
  };
  return {
    adapter,
    context,
    ranges,
    rangeFor,
    selected,
    sync,
    target,
    worksheet,
  };
}

function proposal(): ExcelSpreadsheetProposal {
  return {
    artifactId: '8fd8f6d3-49c1-46bf-8ca9-3573e098c39e',
    version: 2,
    title: 'Plan',
    shape: { dataRows: 1, columns: 2 },
    hasFormulas: true,
    content: { columns: ['Name', 'Total'], rows: [['Ayunis', '=ROW()']] },
    preview: {
      columns: ['Name', 'Total'],
      rows: [['Ayunis', '=ROW()']],
      hiddenRows: 0,
      hiddenColumns: 0,
    },
  };
}

function supported() {
  return true;
}

async function preparedTarget(
  harness: OfficeHarness,
): Promise<SelectedRangeTarget> {
  const strategy = createSelectedRangeStrategy(harness.adapter, supported);
  const result = await strategy.prepare(proposal());
  if (!result.ok) throw new Error(result.code);
  return result.target;
}

describe('createSelectedRangeStrategy', () => {
  it('cannot insert worksheet-bound formulas at another selection', async () => {
    const harness = officeHarness();
    const strategy = createSelectedRangeStrategy(harness.adapter, supported);
    const bound = { ...proposal(), sourceSnapshotId: 'source' };
    expect(strategy.isAvailable(bound)).toBe(false);
    await expect(strategy.prepare(bound)).resolves.toEqual({
      ok: false,
      code: 'source_formula_target',
    });
    await expect(
      strategy.apply(bound, await preparedTarget(harness)),
    ).resolves.toEqual({ ok: false, code: 'source_formula_target' });
    expect(harness.adapter.runWrite).not.toHaveBeenCalled();
  });

  it('previews the exact rectangle anchored at a single selected cell', async () => {
    const harness = officeHarness();
    const result = await createSelectedRangeStrategy(
      harness.adapter,
      supported,
    ).prepare(proposal());

    expect(result).toEqual({
      ok: true,
      target: {
        kind: 'selected_range',
        worksheetName: 'Sheet1',
        address: 'Sheet1!D4:E5',
        anchorAddress: 'Sheet1!D4',
        rowIndex: 3,
        columnIndex: 3,
        rowCount: 2,
        columnCount: 2,
      },
    });
  });

  it('refuses a multi-cell selection before inspecting a target', async () => {
    const harness = officeHarness();
    harness.selected.columnCount = 2;

    await expect(
      createSelectedRangeStrategy(harness.adapter, supported).prepare(
        proposal(),
      ),
    ).resolves.toEqual({ ok: false, code: 'selection_invalid' });
    expect(harness.worksheet.getRangeByIndexes).not.toHaveBeenCalled();
  });

  it.each([
    [
      'occupied cells',
      (harness: OfficeHarness) => {
        harness.target.formulas[0][0] = 'Existing';
      },
      'target_occupied',
    ],
    [
      'a dynamic-array spill value',
      (harness: OfficeHarness) => {
        harness.target.values![0][0] = 'Spilled';
      },
      'target_occupied',
    ],
    [
      'a protected worksheet',
      (harness: OfficeHarness) => {
        harness.worksheet.protection.protected = true;
      },
      'target_protected',
    ],
    [
      'hidden or filtered rows',
      (harness: OfficeHarness) => {
        harness.target.rowHidden = null;
      },
      'target_filtered',
    ],
    [
      'merged cells',
      (harness: OfficeHarness) => {
        harness.target.getMergedAreasOrNullObject.mockReturnValue({
          isNullObject: false,
          load: vi.fn(),
        });
      },
      'target_unsafe',
    ],
    [
      'an existing table',
      (harness: OfficeHarness) => {
        harness.target.getTables.mockReturnValue({
          items: [{ name: 'Existing' }],
          load: vi.fn(),
        });
      },
      'target_unsafe',
    ],
    [
      'a neighboring table that Excel could expand into the target',
      (harness: OfficeHarness) => {
        const above = harness.rangeFor(2, 3, 1, 2);
        above.getTables.mockReturnValue({
          items: [{ name: 'Existing' }],
          load: vi.fn(),
        });
      },
      'target_unsafe',
    ],
  ])('refuses %s before writing', async (_name, arrange, code) => {
    const harness = officeHarness();
    arrange(harness);

    await expect(
      createSelectedRangeStrategy(harness.adapter, supported).prepare(
        proposal(),
      ),
    ).resolves.toEqual({ ok: false, code });
    expect(harness.worksheet.tables.add).not.toHaveBeenCalled();
  });

  it.each([
    ['another cell', 'Sheet1!F6', 1, ''],
    ['an occupied cell', 'Sheet1!F6', 1, 'Existing data'],
    ['a multi-cell range', 'Sheet1!F6:F7', 2, ''],
  ])(
    'reports a changed target when the selection moves to %s',
    async (_case, address, rowCount, value) => {
      const harness = officeHarness();
      const strategy = createSelectedRangeStrategy(harness.adapter, supported);
      const target = await preparedTarget(harness);
      harness.selected.address = address;
      harness.selected.rowCount = rowCount;
      harness.selected.rowIndex = 5;
      harness.selected.columnIndex = 5;
      harness.rangeFor(5, 5, 2, 2).formulas[0][0] = value;

      const result = await strategy.apply(proposal(), target);

      expect(result).toEqual({ ok: false, code: 'target_changed' });
      expect(harness.worksheet.tables.add).not.toHaveBeenCalled();
    },
  );

  it('revalidates occupancy immediately before writing', async () => {
    const harness = officeHarness();
    const strategy = createSelectedRangeStrategy(harness.adapter, supported);
    const target = await preparedTarget(harness);
    harness.target.formulas[0][0] = 'Added after preview';

    const result = await strategy.apply(proposal(), target);

    expect(result).toEqual({ ok: false, code: 'target_occupied' });
    expect(harness.worksheet.tables.add).not.toHaveBeenCalled();
  });

  it('reports an inspection failure before writing as target unavailable', async () => {
    const harness = officeHarness();
    const strategy = createSelectedRangeStrategy(harness.adapter, supported);
    const target = await preparedTarget(harness);
    harness.sync
      .mockReset()
      .mockRejectedValueOnce(new Error('inspection failed'));

    const result = await strategy.apply(proposal(), target);

    expect(result).toEqual({ ok: false, code: 'target_unavailable' });
    expect(harness.worksheet.tables.add).not.toHaveBeenCalled();
  });

  it('writes the complete table and rebases formulas inside the prepared target', async () => {
    const harness = officeHarness();
    const strategy = createSelectedRangeStrategy(harness.adapter, supported);
    const target = await preparedTarget(harness);
    const base = proposal();

    const result = await strategy.apply(
      {
        ...base,
        content: {
          ...base.content,
          rows: [['Ayunis', '=SUM(B2:B10)']],
        },
      },
      target,
    );

    expect(result).toEqual({
      ok: true,
      worksheetName: 'Sheet1',
      address: 'Sheet1!D4:E5',
    });
    expect(harness.ranges.get('3:3:1:2')?.values).toEqual([
      ["'Name", "'Total"],
    ]);
    expect(harness.ranges.get('4:3:1:2')?.formulas).toEqual([
      ['Ayunis', '=SUM(E5:E13)'],
    ]);
    expect(harness.worksheet.tables.add).toHaveBeenCalledWith(
      'Sheet1!D4:E5',
      true,
    );
    expect(harness.target.format.autofitColumns).not.toHaveBeenCalled();
    expect(harness.target.select).toHaveBeenCalledOnce();
  });

  it('clears a partial write so the same target can be retried', async () => {
    const harness = officeHarness();
    const strategy = createSelectedRangeStrategy(harness.adapter, supported);
    const target = await preparedTarget(harness);
    harness.sync
      .mockReset()
      .mockResolvedValueOnce(undefined)
      .mockResolvedValueOnce(undefined)
      .mockResolvedValueOnce(undefined)
      .mockRejectedValueOnce(new Error('row write failed'));

    const result = await strategy.apply(proposal(), target);

    expect(result).toEqual({ ok: false, code: 'write_failed' });
    expect(harness.target.clear).toHaveBeenCalledWith('Contents');

    harness.sync.mockReset().mockResolvedValue(undefined);
    await expect(strategy.apply(proposal(), target)).resolves.toMatchObject({
      ok: true,
    });
  });

  it('removes its table and contents when finalization fails', async () => {
    const harness = officeHarness();
    const strategy = createSelectedRangeStrategy(harness.adapter, supported);
    const target = await preparedTarget(harness);
    const table = { delete: vi.fn() };
    harness.worksheet.tables.add.mockReset().mockReturnValue(table);
    harness.sync
      .mockReset()
      .mockResolvedValueOnce(undefined)
      .mockResolvedValueOnce(undefined)
      .mockResolvedValueOnce(undefined)
      .mockResolvedValueOnce(undefined)
      .mockResolvedValueOnce(undefined)
      .mockRejectedValueOnce(new Error('selection failed'))
      .mockResolvedValueOnce(undefined);

    const result = await strategy.apply(proposal(), target);

    expect(result).toEqual({ ok: false, code: 'write_failed' });
    expect(table.delete).toHaveBeenCalledOnce();
    expect(harness.target.clear).toHaveBeenCalledWith('Contents');
  });

  it('reports when Excel also refuses selected-range cleanup', async () => {
    const harness = officeHarness();
    const strategy = createSelectedRangeStrategy(harness.adapter, supported);
    const target = await preparedTarget(harness);
    harness.sync
      .mockReset()
      .mockResolvedValueOnce(undefined)
      .mockResolvedValueOnce(undefined)
      .mockResolvedValueOnce(undefined)
      .mockRejectedValueOnce(new Error('row write failed'))
      .mockRejectedValueOnce(new Error('cleanup failed'));

    const result = await strategy.apply(proposal(), target);

    expect(result).toEqual({ ok: false, code: 'cleanup_failed' });
  });

  it('refuses safely when merged-area inspection is unsupported', async () => {
    const harness = officeHarness();
    const strategy = createSelectedRangeStrategy(harness.adapter, () => false);

    await expect(strategy.prepare(proposal())).resolves.toEqual({
      ok: false,
      code: 'target_unsupported',
    });
    expect(harness.adapter.runRead).not.toHaveBeenCalled();
  });
});
