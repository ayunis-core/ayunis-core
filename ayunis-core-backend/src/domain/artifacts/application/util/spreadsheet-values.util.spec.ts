import { SpreadsheetContent } from 'src/domain/artifacts/domain/value-objects/spreadsheet-content';
import { evaluateSpreadsheetValues } from './spreadsheet-values.util';

describe('evaluateSpreadsheetValues', () => {
  it('keeps every value of a linked spreadsheet whose headers repeat or are blank', () => {
    const content = SpreadsheetContent.fromGrid({
      columns: ['Standort', 'Minuten', '', 'Minuten'],
      rows: [['Rathaus', 12, 'Januar', '=B2*2']],
    }).serialize();

    const { columns, rows } = evaluateSpreadsheetValues(content);

    expect(
      Object.fromEntries(columns.map((column, i) => [column, rows[0][i]])),
    ).toEqual({
      Standort: 'Rathaus',
      Minuten: 12,
      'Column 3': 'Januar',
      'Minuten 2': 24,
    });
  });
});
