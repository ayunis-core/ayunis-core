import { describe, expect, it, vi } from 'vitest';
import type { ExcelWorkbookAdapter } from '@/features/excel-workbook/host/workbook-adapter';
import {
  createWorkbookSourceSnapshotRegistry,
  type WorkbookSourceSnapshotRegistry,
} from '@/features/excel-workbook/shared/model/workbook-source-snapshot';
import {
  EXCEL_READ_RANGE_TOOL,
  MAX_READ_COLUMNS,
  executeExcelReadRange,
  normalizeReadRange,
  resolveReadTarget,
} from '@/features/excel-workbook/tools/read-range/lib/read-range';

function aRange(overrides: Record<string, unknown> = {}) {
  const worksheet = {
    name: 'Overview',
    visibility: 'Visible',
    load: vi.fn(),
  };
  return {
    address: 'Overview!A1:B2',
    rowIndex: 0,
    columnIndex: 0,
    rowCount: 2,
    columnCount: 2,
    cellCount: 4,
    values: [
      ['Date', 'Total'],
      [46_325, 3],
    ],
    formulas: [
      ['Date', 'Total'],
      [46_325, '=SUM(B1:B1)'],
    ],
    text: [
      ['Date', 'Total'],
      ['29.10.2026', '3'],
    ],
    valueTypes: [
      ['String', 'String'],
      ['Double', 'Double'],
    ],
    worksheet,
    load: vi.fn(),
    ...overrides,
  } as unknown as Excel.Range;
}

function adapterFor(context: Excel.RequestContext): ExcelWorkbookAdapter {
  return {
    async runRead(operation) {
      const loaded = await operation.loadMetadata(context);
      await operation.validateMetadata(loaded);
      await operation.loadData(loaded);
      return operation.project(loaded);
    },
    runWrite: vi.fn(),
  };
}

function dependencies(
  context: Excel.RequestContext,
  snapshots: WorkbookSourceSnapshotRegistry = createWorkbookSourceSnapshotRegistry(),
) {
  return {
    adapter: adapterFor(context),
    signal: new AbortController().signal,
    snapshots,
  };
}

describe('resolveReadTarget', () => {
  it('targets only the requested selection, table, range, or values-only used range', () => {
    const range = aRange();
    const worksheet = {
      getRange: vi.fn(() => range),
      getUsedRange: vi.fn(() => range),
    };
    const workbook = {
      getSelectedRange: vi.fn(() => range),
      tables: { getItem: vi.fn(() => ({ getRange: () => range })) },
      worksheets: {
        getActiveWorksheet: vi.fn(() => worksheet),
        getItem: vi.fn(() => worksheet),
      },
    } as unknown as Excel.Workbook;

    expect(resolveReadTarget(workbook, { target: 'selection' }).range).toBe(
      range,
    );
    expect(
      resolveReadTarget(workbook, {
        target: 'table',
        tableName: 'Budget',
      }).range,
    ).toBe(range);
    expect(
      resolveReadTarget(workbook, {
        target: 'range',
        worksheetName: 'Overview',
        address: 'A1:B2',
      }).range,
    ).toBe(range);
    expect(
      resolveReadTarget(workbook, {
        target: 'used_range',
      }).range,
    ).toBe(range);

    expect(workbook.tables.getItem).toHaveBeenCalledWith('Budget');
    expect(workbook.worksheets.getItem).toHaveBeenCalledWith('Overview');
    expect(worksheet.getRange).toHaveBeenCalledWith('A1:B2');
    expect(worksheet.getUsedRange).toHaveBeenCalledWith(true);
  });
});

describe('normalizeReadRange', () => {
  it('keeps values, display text, formulas, blanks, errors, and table headers distinct', () => {
    const result = normalizeReadRange({
      target: { target: 'table', tableName: 'Budget' },
      worksheetName: 'Overview',
      address: 'Overview!A1:D2',
      rowIndex: 0,
      columnIndex: 0,
      rowCount: 2,
      columnCount: 4,
      values: [
        ['Date', 'Total', 'Comment', 'Status'],
        [46_325, 3, '', '#DIV/0!'],
      ],
      formulas: [
        ['Date', 'Total', 'Comment', 'Status'],
        [46_325, '=SUM(B1:B1)', '', '#DIV/0!'],
      ],
      text: [
        ['Date', 'Total', 'Comment', 'Status'],
        ['29.10.2026', '3', '', '#DIV/0!'],
      ],
      valueTypes: [
        ['String', 'String', 'String', 'String'],
        ['Double', 'Double', 'Empty', 'Error'],
      ],
    });

    expect(result.headers).toEqual(['Date', 'Total', 'Comment', 'Status']);
    expect(result.dimensions).toEqual({ rows: 1, columns: 4, cells: 4 });
    expect(result.cells).toHaveLength(1);
    expect(result.cells[0]).toEqual([
      { type: 'number', value: 46_325, displayText: '29.10.2026' },
      {
        type: 'number',
        value: 3,
        displayText: '3',
        formula: '=SUM(B1:B1)',
      },
      { type: 'blank', value: null, displayText: '' },
      { type: 'error', value: '#DIV/0!', displayText: '#DIV/0!' },
    ]);
  });

  it('reports the headings and width of a table with no rows below its header', () => {
    const result = normalizeReadRange({
      target: { target: 'table', tableName: 'ServiceRequests' },
      worksheetName: 'Overview',
      address: 'Overview!D5:E5',
      rowIndex: 4,
      columnIndex: 3,
      rowCount: 1,
      columnCount: 2,
      values: [['Request', 'Priority']],
      formulas: [['Request', 'Priority']],
      text: [['Request', 'Priority']],
      valueTypes: [['String', 'String']],
    });

    expect(result).toMatchObject({
      headers: ['Request', 'Priority'],
      dimensions: { rows: 0, columns: 2, cells: 0 },
      cells: [],
    });
  });

  it('normalizes a blank used range to no cells', () => {
    expect(
      normalizeReadRange({
        target: { target: 'used_range' },
        worksheetName: 'Blank',
        address: 'Blank!A1',
        rowIndex: 0,
        columnIndex: 0,
        rowCount: 1,
        columnCount: 1,
        values: [['']],
        formulas: [['']],
        text: [['']],
        valueTypes: [['Empty']],
      }),
    ).toMatchObject({
      dimensions: { rows: 0, columns: 0, cells: 0 },
      cells: [],
    });
  });

  it('does not invent a formula for literal text beginning with an equals sign', () => {
    const result = normalizeReadRange({
      target: { target: 'selection' },
      worksheetName: 'Overview',
      address: 'Overview!A1',
      rowIndex: 0,
      columnIndex: 0,
      rowCount: 1,
      columnCount: 1,
      values: [['=pending']],
      formulas: [['=pending']],
      text: [['=pending']],
      valueTypes: [['String']],
    });

    expect(result.cells[0]?.[0]).toEqual({
      type: 'string',
      value: '=pending',
      displayText: '=pending',
    });
  });
});

describe('executeExcelReadRange', () => {
  it("refuses more cells than can fit in Core's anonymous result budget before loading contents", async () => {
    const range = aRange({
      rowCount: 501,
      columnCount: 1,
      cellCount: 501,
    });
    const context = {
      workbook: { getSelectedRange: () => range },
    } as unknown as Excel.RequestContext;

    const result = await executeExcelReadRange(
      { target: 'selection' },
      dependencies(context),
    );

    expect(JSON.parse(result)).toMatchObject({
      error: { code: 'range_too_large' },
    });
    expect(range.load).toHaveBeenCalledTimes(1);
  });

  it('refuses an oversized column count before loading cell contents', async () => {
    const range = aRange({
      rowCount: 1,
      columnCount: MAX_READ_COLUMNS + 1,
      cellCount: MAX_READ_COLUMNS + 1,
    });
    const context = {
      workbook: { getSelectedRange: () => range },
    } as unknown as Excel.RequestContext;

    const result = await executeExcelReadRange(
      { target: 'selection' },
      dependencies(context),
    );

    expect(JSON.parse(result)).toMatchObject({
      error: { code: 'range_too_large' },
    });
    expect(range.load).toHaveBeenCalledTimes(1);
    expect(range.load).toHaveBeenCalledWith([
      'address',
      'rowCount',
      'columnCount',
      'cellCount',
      'rowIndex',
      'columnIndex',
    ]);
  });

  it('refuses a hidden worksheet without reading its cells', async () => {
    const range = aRange();
    range.worksheet.visibility = 'Hidden';
    const context = {
      workbook: { getSelectedRange: () => range },
    } as unknown as Excel.RequestContext;

    const result = await executeExcelReadRange(
      { target: 'selection' },
      dependencies(context),
    );

    expect(JSON.parse(result)).toMatchObject({
      error: { code: 'hidden_worksheet' },
    });
    expect(range.load).toHaveBeenCalledTimes(1);
  });

  it('reads and serializes only the requested range', async () => {
    const range = aRange();
    const context = {
      workbook: { getSelectedRange: () => range },
    } as unknown as Excel.RequestContext;

    const result = await executeExcelReadRange(
      { target: 'selection' },
      dependencies(context),
    );

    expect(JSON.parse(result)).toMatchObject({
      tool: EXCEL_READ_RANGE_TOOL,
      target: { target: 'selection' },
      worksheetName: 'Overview',
      address: 'Overview!A1:B2',
      dimensions: { rows: 2, columns: 2, cells: 4 },
    });
    expect(range.load).toHaveBeenLastCalledWith([
      'values',
      'formulas',
      'text',
      'valueTypes',
    ]);
  });

  it('reports twelve table rows and keeps the full source snapshot for Apply', async () => {
    const headings = ['Request', 'Priority'];
    const rows = Array.from({ length: 12 }, (_, index) => [
      `REQ-${index + 1}`,
      index + 1,
    ]);
    const values = [headings, ...rows];
    const formulas = [
      headings,
      ...rows.map(([request, priority], index) => [
        request,
        index === 0 ? '=C6+1' : priority,
      ]),
    ];
    const range = aRange({
      address: 'Overview!D5:E17',
      rowIndex: 4,
      columnIndex: 3,
      rowCount: 13,
      columnCount: 2,
      cellCount: 26,
      values,
      formulas,
      text: values.map((row) => row.map(String)),
      valueTypes: [
        ['String', 'String'],
        ...rows.map(() => ['String', 'Integer']),
      ],
    });
    const table = {
      id: 'requests-table',
      showHeaders: true,
      load: vi.fn(),
      getRange: () => range,
    };
    const capture = vi.fn().mockReturnValue('snapshot-1');
    const context = {
      workbook: { tables: { getItem: () => table } },
    } as unknown as Excel.RequestContext;

    const result = await executeExcelReadRange(
      { target: 'table', tableName: 'ServiceRequests' },
      {
        ...dependencies(context),
        snapshots: { capture, delete: vi.fn(), get: vi.fn(), clear: vi.fn() },
      },
    );

    const read = JSON.parse(result) as ReturnType<typeof normalizeReadRange>;
    expect(read).toMatchObject({
      sourceSnapshotId: 'snapshot-1',
      headers: headings,
      headerRow: 5,
      address: 'Overview!D5:E17',
      dimensions: { rows: 12, columns: 2, cells: 24 },
    });
    expect(read.cells).toHaveLength(12);
    expect(read.cells[0]).toMatchObject([
      { value: 'REQ-1' },
      { value: 1, formula: '=C6+1' },
    ]);
    expect(capture).toHaveBeenCalledWith(
      expect.objectContaining({
        worksheetName: 'Overview',
        address: 'Overview!D5:E17',
        rowIndex: 4,
        columnIndex: 3,
        rowCount: 13,
        columnCount: 2,
        tableId: 'requests-table',
        values,
        formulas,
      }),
    );
  });

  it('treats a null optional worksheet name like an omitted value', async () => {
    const range = aRange();
    const worksheet = { getRange: vi.fn(() => range) };
    const context = {
      workbook: {
        worksheets: { getActiveWorksheet: vi.fn(() => worksheet) },
      },
    } as unknown as Excel.RequestContext;

    const result = await executeExcelReadRange(
      { target: 'range', address: 'A1:B2', worksheetName: null },
      dependencies(context),
    );

    expect(JSON.parse(result)).toMatchObject({
      tool: EXCEL_READ_RANGE_TOOL,
      target: { target: 'range', address: 'A1:B2' },
    });
    expect(context.workbook.worksheets.getActiveWorksheet).toHaveBeenCalled();
    expect(worksheet.getRange).toHaveBeenCalledWith('A1:B2');
  });

  it('does not report the first data row as headers when table headers are hidden', async () => {
    const range = aRange();
    const table = {
      id: 'table-1',
      showHeaders: false,
      load: vi.fn(),
      getRange: () => range,
    } as unknown as Excel.Table;
    const context = {
      workbook: { tables: { getItem: () => table } },
    } as unknown as Excel.RequestContext;

    const result = await executeExcelReadRange(
      { target: 'table', tableName: 'Budget' },
      dependencies(context),
    );

    const read = JSON.parse(result) as ReturnType<typeof normalizeReadRange>;
    expect(read).not.toHaveProperty('headers');
    expect(read.dimensions).toEqual({ rows: 2, columns: 2, cells: 4 });
    expect(read.cells[0][0].value).toBe('Date');
    expect(table.load).toHaveBeenCalledWith('id,showHeaders');
  });

  it('refuses a serialized payload that Core would truncate in anonymous mode', async () => {
    const largeValue = 'x'.repeat(30_000);
    const range = aRange({
      address: 'Overview!A1',
      rowCount: 1,
      columnCount: 1,
      cellCount: 1,
      values: [[largeValue]],
      formulas: [[largeValue]],
      text: [[largeValue]],
      valueTypes: [['String']],
    });
    const context = {
      workbook: { getSelectedRange: () => range },
    } as unknown as Excel.RequestContext;

    const result = await executeExcelReadRange(
      { target: 'selection' },
      dependencies(context),
    );

    expect(JSON.parse(result)).toMatchObject({
      error: { code: 'payload_too_large' },
    });
  });

  it('rejects a sheet-qualified address before opening an Office request', async () => {
    const adapter = {
      runRead: vi.fn(),
      runWrite: vi.fn(),
    } as unknown as ExcelWorkbookAdapter;

    const result = await executeExcelReadRange(
      { target: 'range', address: 'Other!A1:B2' },
      {
        adapter,
        signal: new AbortController().signal,
        snapshots: createWorkbookSourceSnapshotRegistry(),
      },
    );

    expect(JSON.parse(result)).toMatchObject({
      error: { code: 'invalid_target' },
    });
    expect(adapter.runRead).not.toHaveBeenCalled();
  });
});
