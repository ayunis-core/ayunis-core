import { ToolFactory } from 'src/domain/tools/application/services/tool.factory';
import type { Tool } from 'src/domain/tools/domain/tool.entity';
import { ToolType } from 'src/domain/tools/domain/value-objects/tool-type.enum';

describe('ExcelReadRangeTool', () => {
  const create = (): Tool =>
    new ToolFactory().createTool({ type: ToolType.EXCEL_READ_RANGE });

  it.each([
    { target: 'selection' },
    { target: 'table', tableName: 'Budget' },
    { target: 'range', address: 'A1:C20' },
    {
      target: 'range',
      worksheetName: 'Evaluation 2026',
      address: 'B2:D12',
    },
    { target: 'used_range' },
    { target: 'used_range', worksheetName: 'Overview' },
  ])('accepts the bounded target %j', (params) => {
    expect(create().validateParams(params)).toEqual(params);
  });

  it.each([
    [{ target: 'table' }, "requires 'tableName'"],
    [{ target: 'range' }, "requires 'address'"],
    [
      { target: 'selection', worksheetName: 'Hidden' },
      "does not accept 'worksheetName'",
    ],
    [
      { target: 'used_range', tableName: 'Budget' },
      "does not accept 'tableName'",
    ],
  ])('rejects an ambiguous target %j', (params, message) => {
    expect(() => create().validateParams(params)).toThrow(message);
  });

  it('rejects unknown parameters at the public tool boundary', () => {
    expect(() =>
      create().validateParams({ target: 'selection', includeHidden: true }),
    ).toThrow("unknown parameter 'includeHidden'");
  });

  it.each(['BudgetTable', 'Other!A1:B2', 'A0:B2'])(
    'rejects non-A1 or sheet-qualified address %s',
    (address) => {
      expect(() =>
        create().validateParams({ target: 'range', address }),
      ).toThrow("parameter 'address'");
    },
  );

  it('is a model-facing read tool that may return personal data', () => {
    const tool = create();

    expect(tool.name).toBe('excel__read_range');
    expect(tool.returnsPii).toBe(true);
  });
});
