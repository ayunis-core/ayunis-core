import { describe, expect, it, vi, type Mock } from 'vitest';
import type { ExcelWorkbookAdapter } from '@/features/excel-workbook/host/workbook-adapter';
import { createSourceRangeStrategy } from '@/features/excel-workbook/tools/spreadsheet-apply/lib/source-range-strategy';
import { planSourceTransformation } from '@/features/excel-workbook/tools/spreadsheet-apply/lib/source-range-edit';
import { rangeAddress } from '@/features/excel-workbook/tools/spreadsheet-apply/lib/write-proposal';
import type { SourceRangeTarget } from '@/features/excel-workbook/tools/spreadsheet-apply/model/apply-pipeline';
import type { ExcelSpreadsheetProposal } from '@/features/excel-workbook/tools/spreadsheet-proposal/model/spreadsheet-proposal';
import {
  createWorkbookSourceSnapshotRegistry,
  type WorkbookSourceSnapshot,
  type WorkbookSourceSnapshotRegistry,
} from '@/features/excel-workbook/shared/model/workbook-source-snapshot';

interface RangeFixture {
  address: string;
  rowIndex: number;
  columnIndex: number;
  rowCount: number;
  columnCount: number;
  formulas: unknown[][];
  values: unknown[][];
  rowHidden: boolean | null;
  columnHidden: boolean | null;
  hasSpill: boolean | null;
  load: ReturnType<typeof vi.fn>;
  getMergedAreasOrNullObject: ReturnType<typeof vi.fn>;
  getSpecialCellsOrNullObject: ReturnType<typeof vi.fn>;
  getTables: ReturnType<typeof vi.fn>;
  clear: ReturnType<typeof vi.fn>;
  select: ReturnType<typeof vi.fn>;
  format: { autofitColumns: ReturnType<typeof vi.fn> };
  worksheet: WorksheetFixture;
}

interface WorksheetFixture {
  name: string;
  visibility: string;
  load: ReturnType<typeof vi.fn>;
  getRange: ReturnType<typeof vi.fn>;
  getRangeByIndexes: Mock<
    (row: number, column: number, rows: number, columns: number) => RangeFixture
  >;
  protection: { protected: boolean; load: ReturnType<typeof vi.fn> };
  tables: { add: ReturnType<typeof vi.fn> };
}

interface Harness {
  readonly adapter: ExcelWorkbookAdapter;
  readonly context: Excel.RequestContext;
  readonly ranges: Map<string, RangeFixture>;
  readonly source: RangeFixture;
  readonly target: RangeFixture;
  readonly worksheet: WorksheetFixture;
  readonly sync: ReturnType<typeof vi.fn>;
}

const ORIGINAL = [
  ['Department', 'Amount', ''],
  ['Planning', 42, ''],
  ['Building', 18, ''],
];

function copyGrid(grid: readonly (readonly unknown[])[]): unknown[][] {
  return grid.map((row) => [...row]);
}

function harness(origin = 0): Harness {
  const ranges = new Map<string, RangeFixture>();
  const worksheet = {
    name: 'Overview',
    visibility: 'Visible',
    load: vi.fn(),
    getRange: vi.fn((address: string) => {
      const range = ranges.get(address);
      if (!range) throw new Error(`Unexpected range ${address}`);
      return range;
    }),
    getRangeByIndexes: vi.fn(),
    protection: { protected: false, load: vi.fn() },
    tables: { add: vi.fn() },
  } as WorksheetFixture;
  const aRange = (
    address: string,
    columns: number,
    formulas: unknown[][],
  ): RangeFixture => ({
    address: `Overview!${address}`,
    rowIndex: origin,
    columnIndex: origin,
    rowCount: 3,
    columnCount: columns,
    formulas,
    values: copyGrid(formulas),
    rowHidden: false,
    columnHidden: false,
    hasSpill: false,
    load: vi.fn(),
    getMergedAreasOrNullObject: vi.fn().mockReturnValue({
      isNullObject: true,
      load: vi.fn(),
    }),
    getSpecialCellsOrNullObject: vi.fn().mockReturnValue({
      isNullObject: true,
      load: vi.fn(),
    }),
    getTables: vi.fn().mockReturnValue({ items: [], load: vi.fn() }),
    clear: vi.fn(),
    select: vi.fn(),
    format: { autofitColumns: vi.fn() },
    worksheet,
  });
  const source = aRange(
    rangeAddress(origin, origin, 3, 2),
    2,
    ORIGINAL.map((row) => row.slice(0, 2)),
  );
  const target = aRange(
    rangeAddress(origin, origin, 3, 3),
    3,
    copyGrid(ORIGINAL),
  );
  const headerAddress = rangeAddress(origin, origin, 1, 3);
  const rowsAddress = rangeAddress(origin + 1, origin, 2, 3);
  const header = aRange(headerAddress, 3, [copyGrid(ORIGINAL)[0]]);
  header.rowCount = 1;
  const rows = aRange(rowsAddress, 3, copyGrid(ORIGINAL).slice(1));
  rows.rowIndex = origin + 1;
  rows.rowCount = 2;
  ranges.set(headerAddress, header);
  ranges.set(rowsAddress, rows);
  worksheet.getRangeByIndexes.mockImplementation(
    (row: number, column: number, rowCount: number, columnCount: number) => {
      if (
        row === origin &&
        column === origin &&
        rowCount === 3 &&
        columnCount === 2
      ) {
        return source;
      }
      if (
        row === origin &&
        column === origin &&
        rowCount === 3 &&
        columnCount === 3
      ) {
        return target;
      }
      if (row < 0 || column < 0) throw new Error('Outside the worksheet');
      const address = rangeAddress(row, column, rowCount, columnCount);
      return ranges.get(address) ?? aRange(address, columnCount, []);
    },
  );
  const sync = vi.fn().mockResolvedValue(undefined);
  const context = {
    workbook: {
      worksheets: { getItem: vi.fn().mockReturnValue(worksheet) },
      tables: { getItem: vi.fn() },
    },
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
    runWrite: vi.fn((operation) => operation(context)),
  };
  return { adapter, context, ranges, source, target, worksheet, sync };
}

function proposal(overrides: Partial<ExcelSpreadsheetProposal> = {}) {
  return {
    artifactId: '8fd8f6d3-49c1-46bf-8ca9-3573e098c39e',
    version: 2,
    title: 'Categorized departments',
    sourceSnapshotId: 'snapshot-1',
    shape: { dataRows: 2, columns: 3 },
    hasFormulas: false,
    content: {
      columns: ['Department', 'Amount', 'Category'],
      rows: [
        ['Planning', 42, 'Administration'],
        ['Building', 18, 'Operations'],
      ],
    },
    preview: {
      columns: ['Department', 'Amount', 'Category'],
      rows: [
        ['Planning', 42, 'Administration'],
        ['Building', 18, 'Operations'],
      ],
      hiddenRows: 0,
      hiddenColumns: 0,
    },
    ...overrides,
  } satisfies ExcelSpreadsheetProposal;
}

function snapshots(origin = 0): {
  registry: WorkbookSourceSnapshotRegistry;
  snapshot: WorkbookSourceSnapshot;
} {
  const registry = createWorkbookSourceSnapshotRegistry(() => 'snapshot-1');
  registry.capture({
    kind: 'fixed',
    worksheetName: 'Overview',
    address: `Overview!${rangeAddress(origin, origin, 3, 2)}`,
    rowIndex: origin,
    columnIndex: origin,
    rowCount: 3,
    columnCount: 2,
    values: ORIGINAL.map((row) => row.slice(0, 2)),
    formulas: ORIGINAL.map((row) => row.slice(0, 2)),
  });
  const snapshot = registry.get('snapshot-1');
  if (!snapshot) throw new Error('missing fixture snapshot');
  return { registry, snapshot };
}

function tableSnapshots(): {
  registry: WorkbookSourceSnapshotRegistry;
  snapshot: WorkbookSourceSnapshot;
} {
  const registry = createWorkbookSourceSnapshotRegistry(() => 'snapshot-1');
  registry.capture({
    kind: 'table',
    tableName: 'Budget',
    tableId: 'table-1',
    tableHeadersVisible: true,
    worksheetName: 'Overview',
    address: 'Overview!A1:B3',
    rowIndex: 0,
    columnIndex: 0,
    rowCount: 3,
    columnCount: 2,
    values: ORIGINAL.map((row) => row.slice(0, 2)),
    formulas: ORIGINAL.map((row) => row.slice(0, 2)),
  });
  const snapshot = registry.get('snapshot-1');
  if (!snapshot) throw new Error('missing fixture snapshot');
  return { registry, snapshot };
}

function supported() {
  return true;
}

describe('planSourceTransformation', () => {
  it('refuses a no-op when a null proposal cell matches an Excel blank', () => {
    const { snapshot } = snapshots();
    const blankGrid = [
      ['Department', 'Amount'],
      ['Planning', ''],
      ['Building', 18],
    ];
    const withBlank = {
      ...snapshot,
      values: blankGrid,
      formulas: blankGrid,
    };
    const same = proposal({
      content: {
        columns: ['Department', 'Amount'],
        rows: [
          ['Planning', null],
          ['Building', 18],
        ],
      },
    });

    expect(planSourceTransformation(same, withBlank)).toEqual({
      ok: false,
      code: 'transform_no_changes',
    });
  });

  it('plans only changed and newly added columns at the original source origin', () => {
    const { snapshot } = snapshots();

    expect(planSourceTransformation(proposal(), snapshot)).toMatchObject({
      ok: true,
      changes: [{ columnIndex: 2, rowOffsets: [0, 1, 2] }],
      rowCount: 3,
      columnCount: 3,
    });
  });

  it('refuses no-op, row-changing, and column-shrinking proposals', () => {
    const { snapshot } = snapshots();
    const same = proposal({
      shape: { dataRows: 2, columns: 2 },
      content: {
        columns: ['Department', 'Amount'],
        rows: [
          ['Planning', 42],
          ['Building', 18],
        ],
      },
    });
    expect(planSourceTransformation(same, snapshot)).toEqual({
      ok: false,
      code: 'transform_no_changes',
    });
    expect(
      planSourceTransformation(
        proposal({
          shape: { dataRows: 1, columns: 3 },
          content: {
            columns: ['Department', 'Amount', 'Category'],
            rows: [['Planning', 42, 'Administration']],
          },
        }),
        snapshot,
      ),
    ).toEqual({ ok: false, code: 'transform_shape_invalid' });
  });

  it('compares source formulas in worksheet coordinates, including cells outside the source', () => {
    const registry = createWorkbookSourceSnapshotRegistry(() => 'snapshot-1');
    registry.capture({
      kind: 'fixed',
      worksheetName: 'Overview',
      address: 'Overview!D4:E5',
      rowIndex: 3,
      columnIndex: 3,
      rowCount: 2,
      columnCount: 2,
      values: [
        ['Name', 'Total'],
        ['Ayunis', 42],
      ],
      formulas: [
        ['Name', 'Total'],
        ['Ayunis', '=D5*$B$1'],
      ],
    });
    const snapshot = registry.get('snapshot-1');
    if (!snapshot) throw new Error('missing fixture snapshot');
    const formulaProposal = proposal({
      shape: { dataRows: 1, columns: 2 },
      hasFormulas: true,
      content: {
        columns: ['Name', 'Total'],
        rows: [['Ayunis', '=D5*$B$1']],
      },
    });

    expect(
      planSourceTransformation(formulaProposal, snapshot, [
        { rowIndex: 4, columnIndex: 4, rowCount: 1, columnCount: 1 },
      ]),
    ).toEqual({
      ok: false,
      code: 'transform_no_changes',
    });
  });

  it('treats unchanged plus, minus, and equals-prefixed text as a no-op', () => {
    const { snapshot } = snapshots();
    const source = [
      ['Phone', 'Code'],
      ['+49 123', '01067'],
      ['-pending', '=Notes'],
    ];
    const same = proposal({
      content: { columns: source[0], rows: source.slice(1) },
    });

    expect(
      planSourceTransformation(same, {
        ...snapshot,
        values: source,
        formulas: source,
      }),
    ).toEqual({
      ok: false,
      code: 'transform_no_changes',
    });
  });

  it('writes worksheet formulas and restores changed literals and genuine formulas with their original types', () => {
    const { snapshot } = snapshots(4);
    const values = [
      ['Value', 'Total'],
      ['01067', 42],
      ['=pending', '=same'],
    ];
    const formulas = [
      ['Value', 'Total'],
      ['01067', '=E6*$B$1'],
      ['=pending', '=same'],
    ];
    const planned = planSourceTransformation(
      proposal({
        content: {
          columns: values[0] as string[],
          rows: [
            ['50%', '=E6*$B$2'],
            ['1/2', 'Updated'],
          ],
        },
      }),
      { ...snapshot, values, formulas },
      [{ rowIndex: 5, columnIndex: 5, rowCount: 2, columnCount: 1 }],
    );

    expect(planned).toMatchObject({
      ok: true,
      changes: [
        { columnIndex: 0, rowOffsets: [1, 2] },
        { columnIndex: 1, rowOffsets: [1, 2] },
      ],
      edits: [
        [
          { write: null, restore: null },
          { write: null, restore: null },
        ],
        [
          { write: "'50%", restore: "'01067" },
          { write: '=E6*$B$2', restore: '=E6*$B$1' },
        ],
        [
          { write: "'1/2", restore: "'=pending" },
          { write: "'Updated", restore: '=same' },
        ],
      ],
    });
  });
});

describe('createSourceRangeStrategy', () => {
  it.each(['B1:D1', 'A2:A4'])(
    'refuses a table at %s that can expand into the target',
    async (address) => {
      const office = harness(1);
      const { registry } = snapshots(1);
      office.ranges.set(address, {
        ...office.target,
        getTables: vi.fn().mockReturnValue({
          items: [{ id: 'unrelated' }],
          load: vi.fn(),
        }),
      });

      await expect(
        createSourceRangeStrategy(office.adapter, registry, supported).prepare(
          proposal(),
        ),
      ).resolves.toEqual({ ok: false, code: 'target_unsafe' });
    },
  );

  it('refuses a table added next to the target after preview', async () => {
    const office = harness(1);
    const { registry } = snapshots(1);
    const strategy = createSourceRangeStrategy(
      office.adapter,
      registry,
      supported,
    );
    const prepared = await strategy.prepare(proposal());
    if (!prepared.ok) throw new Error(prepared.code);
    office.ranges.set('A2:A4', {
      ...office.target,
      getTables: vi.fn().mockReturnValue({
        items: [{ id: 'unrelated' }],
        load: vi.fn(),
      }),
    });

    await expect(strategy.apply(proposal(), prepared.target)).resolves.toEqual({
      ok: false,
      code: 'target_unsafe',
    });
    expect(office.target.select).not.toHaveBeenCalled();
  });

  it('writes an explicit blank to clear a populated cell', async () => {
    const office = harness();
    const { registry } = snapshots();
    const strategy = createSourceRangeStrategy(
      office.adapter,
      registry,
      supported,
    );
    const clear = proposal({
      content: {
        columns: ['Department', 'Amount', 'Category'],
        rows: [
          ['Planning', null, 'Administration'],
          ['Building', 18, 'Operations'],
        ],
      },
    });
    const prepared = await strategy.prepare(clear);
    if (!prepared.ok) throw new Error(prepared.code);

    await expect(strategy.apply(clear, prepared.target)).resolves.toMatchObject(
      { ok: true },
    );
    expect(office.target.formulas[1]).toEqual([null, '', "'Administration"]);
  });

  it('only offers source Apply for a value-only proposal with a live snapshot', () => {
    const office = harness();
    const { registry } = snapshots();
    const strategy = createSourceRangeStrategy(
      office.adapter,
      registry,
      supported,
    );

    expect(strategy.isAvailable(proposal())).toBe(true);
    registry.delete('snapshot-1');
    expect(strategy.isAvailable(proposal())).toBe(false);
  });

  it('offers recovery for a worksheet-bound formula after its snapshot expires', async () => {
    const office = harness();
    const registry = createWorkbookSourceSnapshotRegistry();
    const strategy = createSourceRangeStrategy(
      office.adapter,
      registry,
      supported,
    );
    const bound = proposal({ hasFormulas: true });

    expect(strategy.isAvailable(bound)).toBe(true);
    await expect(strategy.prepare(bound)).resolves.toEqual({
      ok: false,
      code: 'source_unavailable',
    });
    expect(office.adapter.runRead).not.toHaveBeenCalled();
  });

  it('refuses a missing source snapshot without opening Excel', async () => {
    const office = harness();
    const registry = createWorkbookSourceSnapshotRegistry();

    await expect(
      createSourceRangeStrategy(office.adapter, registry, supported).prepare(
        proposal(),
      ),
    ).resolves.toEqual({ ok: false, code: 'source_unavailable' });
    expect(office.adapter.runRead).not.toHaveBeenCalled();
  });

  it('refuses a resized source without writing', async () => {
    const office = harness();
    const { registry } = snapshots();
    office.source.columnCount = 3;

    await expect(
      createSourceRangeStrategy(office.adapter, registry, supported).prepare(
        proposal(),
      ),
    ).resolves.toEqual({ ok: false, code: 'source_resized' });
    expect(office.worksheet.tables.add).not.toHaveBeenCalled();
  });

  it('refuses a source edited after it was read without writing', async () => {
    const office = harness();
    const { registry } = snapshots();
    office.source.formulas[1][1] = 43;
    office.source.values[1][1] = 43;

    const result = await createSourceRangeStrategy(
      office.adapter,
      registry,
      supported,
    ).prepare(proposal());

    expect(result).toEqual({ ok: false, code: 'source_changed' });
    expect(office.ranges.get('A1:C1')?.values).toEqual([ORIGINAL[0]]);
  });

  it('refuses occupied right-side expansion cells', async () => {
    const office = harness();
    const { registry } = snapshots();
    office.target.formulas[1][2] = 'Existing';
    office.target.values[1][2] = 'Existing';

    await expect(
      createSourceRangeStrategy(office.adapter, registry, supported).prepare(
        proposal(),
      ),
    ).resolves.toEqual({ ok: false, code: 'target_occupied' });
  });

  it.each([
    [
      'a protected worksheet',
      (office: Harness) => {
        office.worksheet.protection.protected = true;
      },
      'target_protected',
    ],
    [
      'hidden or filtered cells',
      (office: Harness) => {
        office.target.rowHidden = null;
      },
      'target_filtered',
    ],
    [
      'merged cells',
      (office: Harness) => {
        office.target.getMergedAreasOrNullObject.mockReturnValue({
          isNullObject: false,
          load: vi.fn(),
        });
      },
      'target_unsafe',
    ],
    [
      'a full dynamic-array spill',
      (office: Harness) => {
        office.target.hasSpill = true;
      },
      'target_spill',
    ],
    [
      'a mixed dynamic-array spill',
      (office: Harness) => {
        office.target.hasSpill = null;
      },
      'target_spill',
    ],
    [
      'an unrelated Excel table',
      (office: Harness) => {
        office.target.getTables.mockReturnValue({
          items: [{ name: 'Other' }],
          load: vi.fn(),
        });
      },
      'target_unsafe',
    ],
  ])('refuses %s before writing', async (_name, arrange, code) => {
    const office = harness();
    const { registry } = snapshots();
    arrange(office);

    await expect(
      createSourceRangeStrategy(office.adapter, registry, supported).prepare(
        proposal(),
      ),
    ).resolves.toEqual({ ok: false, code });
    expect(office.worksheet.tables.add).not.toHaveBeenCalled();
  });

  it.each([true, null])(
    'refuses a spill (hasSpill %s) that appears after preview before resizing or writing',
    async (hasSpill) => {
      const office = harness();
      const { registry } = tableSnapshots();
      const table = {
        id: 'table-1',
        name: 'Budget',
        showHeaders: true,
        load: vi.fn(),
        getRange: vi.fn().mockReturnValue(office.source),
        resize: vi.fn(),
      } as unknown as Excel.Table;
      const getTable = office.context.workbook.tables
        .getItem as unknown as ReturnType<typeof vi.fn>;
      getTable.mockReturnValue(table);
      office.target.getTables.mockReturnValue({
        items: [{ id: 'table-1', name: 'Budget' }],
        load: vi.fn(),
      });
      const strategy = createSourceRangeStrategy(
        office.adapter,
        registry,
        supported,
      );
      const prepared = await strategy.prepare(proposal());
      if (!prepared.ok) throw new Error(prepared.code);
      office.target.hasSpill = hasSpill;

      await expect(
        strategy.apply(proposal(), prepared.target),
      ).resolves.toEqual({ ok: false, code: 'target_spill' });
      expect(table.resize).not.toHaveBeenCalled();
      expect(office.target.formulas).toEqual(ORIGINAL);
      expect(office.target.select).not.toHaveBeenCalled();
      expect(strategy.isAvailable(proposal())).toBe(true);
    },
  );

  it('revalidates the source immediately before applying the preview', async () => {
    const office = harness();
    const { registry } = snapshots();
    const strategy = createSourceRangeStrategy(
      office.adapter,
      registry,
      supported,
    );
    const prepared = await strategy.prepare(proposal());
    if (!prepared.ok) throw new Error(prepared.code);
    office.source.formulas[2][1] = 19;
    office.source.values[2][1] = 19;

    await expect(strategy.apply(proposal(), prepared.target)).resolves.toEqual({
      ok: false,
      code: 'source_changed',
    });
    expect(office.ranges.get('A1:C1')?.values).toEqual([ORIGINAL[0]]);
  });

  it('writes the exact preview without creating a second Excel table', async () => {
    const office = harness();
    const { registry } = snapshots();
    const strategy = createSourceRangeStrategy(
      office.adapter,
      registry,
      supported,
    );
    const prepared = await strategy.prepare(proposal());
    if (!prepared.ok) throw new Error(prepared.code);

    const result = await strategy.apply(proposal(), prepared.target);

    expect(result).toEqual({
      ok: true,
      worksheetName: 'Overview',
      address: 'Overview!A1:C3',
    });
    expect(office.target.formulas).toEqual([
      [null, null, "'Category"],
      [null, null, "'Administration"],
      [null, null, "'Operations"],
    ]);
    expect(strategy.isAvailable(proposal())).toBe(false);
    expect(office.worksheet.tables.add).not.toHaveBeenCalled();
  });

  it('resizes the exact source table instead of creating an overlapping table', async () => {
    const office = harness();
    const { registry } = tableSnapshots();
    const table = {
      id: 'table-1',
      name: 'Budget',
      showHeaders: true,
      load: vi.fn(),
      getRange: vi.fn().mockReturnValue(office.source),
      resize: vi.fn(),
    } as unknown as Excel.Table;
    const getTable = office.context.workbook.tables
      .getItem as unknown as ReturnType<typeof vi.fn>;
    getTable.mockReturnValue(table);
    office.target.getTables.mockReturnValue({
      items: [{ id: 'table-1', name: 'Budget' }],
      load: vi.fn(),
    });
    const strategy = createSourceRangeStrategy(
      office.adapter,
      registry,
      supported,
    );
    const prepared = await strategy.prepare(proposal());
    if (!prepared.ok) throw new Error(prepared.code);

    await expect(
      strategy.apply(proposal(), prepared.target),
    ).resolves.toMatchObject({
      ok: true,
    });
    expect(table.resize).toHaveBeenCalledWith(office.target);
    expect(office.worksheet.tables.add).not.toHaveBeenCalled();
  });

  it('clears the former table columns without writing beside the restored table', async () => {
    const office = harness();
    const { registry } = tableSnapshots();
    let expanded = false;
    let expansionHeader: unknown;
    const resize = vi.fn((range: RangeFixture) => {
      expanded = range === office.target;
      if (expanded) expansionHeader = 'Column3';
    });
    const formerColumns = office.worksheet.getRangeByIndexes(0, 2, 3, 1);
    office.ranges.set('C1:C3', formerColumns);
    formerColumns.clear.mockImplementation(() => {
      if (!expanded) expansionHeader = '';
    });
    const table = {
      id: 'table-1',
      name: 'Budget',
      showHeaders: true,
      load: vi.fn(),
      getRange: vi.fn().mockReturnValue(office.source),
      resize,
    } as unknown as Excel.Table;
    const getTable = office.context.workbook.tables
      .getItem as unknown as ReturnType<typeof vi.fn>;
    getTable.mockReturnValue(table);
    office.target.getTables.mockReturnValue({
      items: [{ id: 'table-1', name: 'Budget' }],
      load: vi.fn(),
    });
    Object.defineProperty(office.target, 'formulas', {
      get: () => ORIGINAL,
      set: (grid: unknown[][]) => {
        const header = grid[0][2];
        if (!expanded && header !== null) expanded = true;
        expansionHeader = expanded && header === '' ? 'Column3' : header;
      },
    });
    const strategy = createSourceRangeStrategy(
      office.adapter,
      registry,
      supported,
    );
    const prepared = await strategy.prepare(proposal());
    if (!prepared.ok) throw new Error(prepared.code);
    office.sync
      .mockReset()
      .mockResolvedValueOnce(undefined)
      .mockResolvedValueOnce(undefined)
      .mockResolvedValueOnce(undefined)
      .mockResolvedValueOnce(undefined)
      .mockRejectedValueOnce(new Error('partial row write'))
      .mockResolvedValueOnce(undefined);

    await expect(strategy.apply(proposal(), prepared.target)).resolves.toEqual({
      ok: false,
      code: 'write_failed',
    });
    expect(resize).toHaveBeenNthCalledWith(1, office.target);
    expect(resize).toHaveBeenNthCalledWith(2, office.source);
    expect(formerColumns.clear).toHaveBeenCalledWith('Contents');
    expect(expanded).toBe(false);
    expect(expansionHeader).toBe('');
  });

  it('refuses a table deleted and recreated with the same name and contents', async () => {
    const office = harness();
    const { registry } = tableSnapshots();
    const replacementTable = {
      id: 'table-2',
      name: 'Budget',
      showHeaders: true,
      load: vi.fn(),
      getRange: vi.fn().mockReturnValue(office.source),
      resize: vi.fn(),
    } as unknown as Excel.Table;
    const getTable = office.context.workbook.tables
      .getItem as unknown as ReturnType<typeof vi.fn>;
    getTable.mockReturnValue(replacementTable);

    await expect(
      createSourceRangeStrategy(office.adapter, registry, supported).prepare(
        proposal(),
      ),
    ).resolves.toEqual({ ok: false, code: 'source_resized' });
    expect(office.worksheet.tables.add).not.toHaveBeenCalled();
  });

  it('restores source cells and clears previously blank expansion cells after a partial write', async () => {
    const office = harness();
    const { registry } = snapshots();
    const strategy = createSourceRangeStrategy(
      office.adapter,
      registry,
      supported,
    );
    const prepared = await strategy.prepare(proposal());
    if (!prepared.ok) throw new Error(prepared.code);
    let current: unknown[][] = ORIGINAL.map(([department, amount]) => [
      department,
      amount,
      null,
    ]);
    Object.defineProperty(office.target, 'formulas', {
      get: () => current,
      set: (value: unknown[][]) => {
        current = current.map((row, rowIndex) =>
          row.map((cell, columnIndex) => value[rowIndex][columnIndex] ?? cell),
        );
      },
    });
    office.sync
      .mockReset()
      .mockResolvedValueOnce(undefined)
      .mockResolvedValueOnce(undefined)
      .mockResolvedValueOnce(undefined)
      .mockImplementationOnce(() => {
        current = [
          ['Department', 'Amount', 'Category'],
          ['Planning', 42, 'Administration'],
          ['Building', 18, 'Operations'],
        ];
        throw new Error('partial row write');
      })
      .mockResolvedValueOnce(undefined);

    await expect(strategy.apply(proposal(), prepared.target)).resolves.toEqual({
      ok: false,
      code: 'write_failed',
    });
    expect(current).toEqual(ORIGINAL);
  });

  it('reports when Excel refuses restoration after a partial write', async () => {
    const office = harness();
    const { registry } = snapshots();
    const strategy = createSourceRangeStrategy(
      office.adapter,
      registry,
      supported,
    );
    const prepared = await strategy.prepare(proposal());
    if (!prepared.ok) throw new Error(prepared.code);
    office.sync
      .mockReset()
      .mockResolvedValueOnce(undefined)
      .mockResolvedValueOnce(undefined)
      .mockResolvedValueOnce(undefined)
      .mockRejectedValueOnce(new Error('partial row write'))
      .mockRejectedValueOnce(new Error('restore failed'));

    await expect(strategy.apply(proposal(), prepared.target)).resolves.toEqual({
      ok: false,
      code: 'cleanup_failed',
    });
  });

  it('returns the planned target details for inline confirmation', async () => {
    const office = harness();
    const { registry } = snapshots();
    const result = await createSourceRangeStrategy(
      office.adapter,
      registry,
      supported,
    ).prepare(proposal());

    expect(result).toMatchObject({
      ok: true,
      target: {
        kind: 'source_range',
        address: 'Overview!A1:C3',
        changes: [{ columnIndex: 2, rowOffsets: [0, 1, 2] }],
      } satisfies Partial<SourceRangeTarget>,
    });
  });
});
