import { describe, expect, it } from 'vitest';
import {
  isFormulaCell,
  MAX_SPREADSHEET_COLUMNS,
  MAX_SPREADSHEET_FORMULA_LENGTH,
  MAX_SPREADSHEET_ROWS,
  parseSpreadsheetContent,
  parseSpreadsheetContentLenient,
  serializeSpreadsheetContent,
  SpreadsheetFormatError,
  SPREADSHEET_CONTENT_FORMAT,
} from './index';

const content = (overrides: Record<string, unknown> = {}) =>
  JSON.stringify({
    format: SPREADSHEET_CONTENT_FORMAT,
    columns: ['Name', 'Total'],
    rows: [['Ayunis', 2]],
    ...overrides,
  });

describe('parseSpreadsheetContent', () => {
  it('validates the shared format and preserves valid ragged rows', () => {
    expect(
      parseSpreadsheetContent(content({ rows: [['Ayunis']] })).rows,
    ).toEqual([['Ayunis']]);
  });

  it('round-trips Boolean constants, Boolean text and Boolean formulas', () => {
    const grid = {
      columns: ['Enabled', 'Visible', 'Text', 'Formula'],
      rows: [[true, false, 'TRUE', '=TRUE()']],
    };
    const raw = content(grid);

    expect(parseSpreadsheetContent(raw)).toMatchObject(grid);
    expect(parseSpreadsheetContentLenient(raw).data).toEqual(grid);
    expect(JSON.parse(serializeSpreadsheetContent(grid))).toMatchObject(grid);
  });

  it('can require canonical rows for workbook application', () => {
    expect(() =>
      parseSpreadsheetContent(content({ rows: [['Ayunis']] }), {
        requireCanonicalRows: true,
      }),
    ).toThrow(SpreadsheetFormatError);
  });

  it('enforces the shared column and row limits', () => {
    expect(() =>
      parseSpreadsheetContent(
        content({
          columns: Array.from(
            { length: MAX_SPREADSHEET_COLUMNS + 1 },
            (_, index) => `${index}`,
          ),
        }),
      ),
    ).toThrow(SpreadsheetFormatError);
    expect(() =>
      parseSpreadsheetContent(
        content({
          rows: Array.from({ length: MAX_SPREADSHEET_ROWS + 1 }, () => []),
        }),
      ),
    ).toThrow(SpreadsheetFormatError);
  });

  it('rejects invalid cells and oversized formulas', () => {
    expect(() => parseSpreadsheetContent(content({ rows: [[{}, 2]] }))).toThrow(
      SpreadsheetFormatError,
    );
    expect(() =>
      parseSpreadsheetContent(
        content({
          rows: [[`=${'A1+'.repeat(MAX_SPREADSHEET_FORMULA_LENGTH)}`]],
        }),
      ),
    ).toThrow(SpreadsheetFormatError);
  });
});

describe('parseSpreadsheetContentLenient', () => {
  it('normalizes rows and replaces invalid cells for the editor recovery path', () => {
    const result = parseSpreadsheetContentLenient(
      content({ rows: [['Ayunis'], [{}, 'kept', 'ignored']] }),
    );

    expect(result).toEqual({
      data: {
        columns: ['Name', 'Total'],
        rows: [
          ['Ayunis', null],
          [null, 'kept'],
        ],
      },
      isValid: true,
    });
  });

  it('returns an invalid empty grid for malformed outer content', () => {
    expect(parseSpreadsheetContentLenient('not json')).toEqual({
      data: { columns: [], rows: [] },
      isValid: false,
    });
  });
});

describe('serializeSpreadsheetContent', () => {
  it('owns row canonicalization', () => {
    const serialized = serializeSpreadsheetContent({
      columns: ['A', 'B'],
      rows: [['short'], ['one', 'two', 'ignored']],
    });

    expect(parseSpreadsheetContent(serialized).rows).toEqual([
      ['short', null],
      ['one', 'two'],
    ]);
  });
});

describe('isFormulaCell', () => {
  it('identifies formulas without treating ordinary text as one', () => {
    expect(isFormulaCell('=SUM(A1:A2)')).toBe(true);
    expect(isFormulaCell('a = b')).toBe(false);
    expect(isFormulaCell(2)).toBe(false);
  });
});
