import {
  isFormulaCell,
  SpreadsheetContent,
  SPREADSHEET_CONTENT_FORMAT,
} from './spreadsheet-content';
import {
  MAX_SPREADSHEET_COLUMNS,
  MAX_SPREADSHEET_FORMULA_LENGTH,
  MAX_SPREADSHEET_ROWS,
} from '@ayunis/spreadsheet-format';
import {
  ArtifactContentTooLargeError,
  InvalidSpreadsheetContentError,
} from 'src/domain/artifacts/domain/artifact-content.errors';

describe('SpreadsheetContent', () => {
  const validContent = JSON.stringify({
    format: SPREADSHEET_CONTENT_FORMAT,
    columns: ['Item', 'Amount'],
    rows: [
      ['Rent', 1200],
      ['Food', 450.5],
      ['Misc', null],
    ],
  });

  describe('parse', () => {
    it('should parse valid spreadsheet content', () => {
      const result = SpreadsheetContent.parse(validContent);

      expect(result.format).toBe(SPREADSHEET_CONTENT_FORMAT);
      expect(result.columns).toEqual(['Item', 'Amount']);
      expect(result.rows).toEqual([
        ['Rent', 1200],
        ['Food', 450.5],
        ['Misc', null],
      ]);
    });

    it('should reject content that is not valid JSON', () => {
      expect(() => SpreadsheetContent.parse('not json {')).toThrow(
        InvalidSpreadsheetContentError,
      );
    });

    it('should reject JSON that is not an object', () => {
      expect(() => SpreadsheetContent.parse('[1, 2, 3]')).toThrow(
        InvalidSpreadsheetContentError,
      );
      expect(() => SpreadsheetContent.parse('"text"')).toThrow(
        InvalidSpreadsheetContentError,
      );
    });

    it('should reject content with a wrong or missing format literal', () => {
      const wrongFormat = JSON.stringify({
        format: 'spreadsheet-v2',
        columns: ['A'],
        rows: [],
      });
      const missingFormat = JSON.stringify({ columns: ['A'], rows: [] });

      expect(() => SpreadsheetContent.parse(wrongFormat)).toThrow(
        InvalidSpreadsheetContentError,
      );
      expect(() => SpreadsheetContent.parse(missingFormat)).toThrow(
        InvalidSpreadsheetContentError,
      );
    });

    it('should reject empty or non-array columns', () => {
      const emptyColumns = JSON.stringify({
        format: SPREADSHEET_CONTENT_FORMAT,
        columns: [],
        rows: [],
      });
      const nonArrayColumns = JSON.stringify({
        format: SPREADSHEET_CONTENT_FORMAT,
        columns: 'Item',
        rows: [],
      });

      expect(() => SpreadsheetContent.parse(emptyColumns)).toThrow(
        InvalidSpreadsheetContentError,
      );
      expect(() => SpreadsheetContent.parse(nonArrayColumns)).toThrow(
        InvalidSpreadsheetContentError,
      );
    });

    it('should reject non-string column headers', () => {
      const content = JSON.stringify({
        format: SPREADSHEET_CONTENT_FORMAT,
        columns: ['Item', 42],
        rows: [],
      });

      expect(() => SpreadsheetContent.parse(content)).toThrow(
        InvalidSpreadsheetContentError,
      );
    });

    it('should reject more columns than the maximum', () => {
      const content = JSON.stringify({
        format: SPREADSHEET_CONTENT_FORMAT,
        columns: Array.from(
          { length: MAX_SPREADSHEET_COLUMNS + 1 },
          (_, i) => `Col ${i}`,
        ),
        rows: [],
      });

      expect(() => SpreadsheetContent.parse(content)).toThrow(
        InvalidSpreadsheetContentError,
      );
    });

    it('should reject more rows than the maximum', () => {
      const content = JSON.stringify({
        format: SPREADSHEET_CONTENT_FORMAT,
        columns: ['A'],
        rows: Array.from({ length: MAX_SPREADSHEET_ROWS + 1 }, () => ['x']),
      });

      expect(() => SpreadsheetContent.parse(content)).toThrow(
        InvalidSpreadsheetContentError,
      );
    });

    it('should reject rows that are not arrays', () => {
      const content = JSON.stringify({
        format: SPREADSHEET_CONTENT_FORMAT,
        columns: ['A'],
        rows: ['not-an-array'],
      });

      expect(() => SpreadsheetContent.parse(content)).toThrow(
        InvalidSpreadsheetContentError,
      );
    });

    it('should reject non-scalar cells', () => {
      const withObject = JSON.stringify({
        format: SPREADSHEET_CONTENT_FORMAT,
        columns: ['A'],
        rows: [[{ nested: true }]],
      });
      const withArray = JSON.stringify({
        format: SPREADSHEET_CONTENT_FORMAT,
        columns: ['A'],
        rows: [[[true]]],
      });

      expect(() => SpreadsheetContent.parse(withObject)).toThrow(
        InvalidSpreadsheetContentError,
      );
      expect(() => SpreadsheetContent.parse(withArray)).toThrow(
        InvalidSpreadsheetContentError,
      );
    });

    it('should accept ragged rows (normalization happens on serialize)', () => {
      const content = JSON.stringify({
        format: SPREADSHEET_CONTENT_FORMAT,
        columns: ['A', 'B'],
        rows: [['only-one-cell']],
      });

      const result = SpreadsheetContent.parse(content);

      expect(result.rows).toEqual([['only-one-cell']]);
    });
  });

  describe('serialize', () => {
    it('should serialize with the format literal and round-trip through parse', () => {
      const serialized = SpreadsheetContent.fromGrid({
        columns: ['Item', 'Amount'],
        rows: [['Rent', 1200]],
      }).serialize();

      const parsed = SpreadsheetContent.parse(serialized);
      expect(parsed.format).toBe(SPREADSHEET_CONTENT_FORMAT);
      expect(parsed.columns).toEqual(['Item', 'Amount']);
      expect(parsed.rows).toEqual([['Rent', 1200]]);
    });

    it('should pad short rows with null to the column count', () => {
      const serialized = SpreadsheetContent.fromGrid({
        columns: ['A', 'B', 'C'],
        rows: [['x']],
      }).serialize();

      expect(SpreadsheetContent.parse(serialized).rows).toEqual([
        ['x', null, null],
      ]);
    });

    it('should truncate rows longer than the column count', () => {
      const serialized = SpreadsheetContent.fromGrid({
        columns: ['A', 'B'],
        rows: [['x', 'y', 'z']],
      }).serialize();

      expect(SpreadsheetContent.parse(serialized).rows).toEqual([['x', 'y']]);
    });

    it('should reject more columns than the maximum', () => {
      expect(() =>
        SpreadsheetContent.fromGrid({
          columns: Array.from(
            { length: MAX_SPREADSHEET_COLUMNS + 1 },
            (_, i) => `Col ${i}`,
          ),
          rows: [],
        }).serialize(),
      ).toThrow(InvalidSpreadsheetContentError);
    });

    it('should reject more rows than the maximum', () => {
      expect(() =>
        SpreadsheetContent.fromGrid({
          columns: ['A'],
          rows: Array.from({ length: MAX_SPREADSHEET_ROWS + 1 }, () => ['x']),
        }).serialize(),
      ).toThrow(InvalidSpreadsheetContentError);
    });

    it('should reject non-finite numbers', () => {
      expect(() =>
        SpreadsheetContent.fromGrid({
          columns: ['A'],
          rows: [[Number.NaN]],
        }).serialize(),
      ).toThrow(InvalidSpreadsheetContentError);
      expect(() =>
        SpreadsheetContent.fromGrid({
          columns: ['A'],
          rows: [[Number.POSITIVE_INFINITY]],
        }).serialize(),
      ).toThrow(InvalidSpreadsheetContentError);
    });

    it('should reject serialized content exceeding the maximum length', () => {
      expect(() =>
        SpreadsheetContent.fromGrid({
          columns: ['A', 'B'],
          rows: Array.from({ length: 300 }, () => ['x'.repeat(2000), null]),
        }).serialize(),
      ).toThrow(ArtifactContentTooLargeError);
    });

    it('should be idempotent for already-canonical content', () => {
      const first = SpreadsheetContent.fromGrid({
        columns: ['A', 'B'],
        rows: [['x', 1]],
      }).serialize();
      const second = SpreadsheetContent.parse(first).serialize();

      expect(second).toBe(first);
    });
  });

  describe('formula cells', () => {
    it('should identify formula cells by the leading equals sign', () => {
      expect(isFormulaCell('=SUM(B2:B4)')).toBe(true);
      expect(isFormulaCell('=A1')).toBe(true);
      expect(isFormulaCell('plain text')).toBe(false);
      expect(isFormulaCell('a = b')).toBe(false);
      expect(isFormulaCell(42)).toBe(false);
      expect(isFormulaCell(null)).toBe(false);
    });

    it('should accept formula cells through parse and serialize', () => {
      const content = JSON.stringify({
        format: SPREADSHEET_CONTENT_FORMAT,
        columns: ['Item', 'Amount'],
        rows: [
          ['Rent', 1200],
          ['Total', '=SUM(B2:B2)'],
        ],
      });

      const parsed = SpreadsheetContent.parse(content);
      expect(parsed.rows[1][1]).toBe('=SUM(B2:B2)');

      const roundTripped = SpreadsheetContent.parse(parsed.serialize());
      expect(roundTripped.rows[1][1]).toBe('=SUM(B2:B2)');
    });

    it('should reject formulas longer than the maximum length', () => {
      const longFormula = `=SUM(${'A1,'.repeat(MAX_SPREADSHEET_FORMULA_LENGTH / 3)}A1)`;
      const content = JSON.stringify({
        format: SPREADSHEET_CONTENT_FORMAT,
        columns: ['A'],
        rows: [[longFormula]],
      });

      expect(() => SpreadsheetContent.parse(content)).toThrow(
        InvalidSpreadsheetContentError,
      );
    });

    it('should not cap plain string cells at the formula length limit', () => {
      const longText = 'x'.repeat(MAX_SPREADSHEET_FORMULA_LENGTH + 100);
      const serialized = SpreadsheetContent.fromGrid({
        columns: ['A'],
        rows: [[longText]],
      }).serialize();

      expect(SpreadsheetContent.parse(serialized).rows[0][0]).toBe(longText);
    });
  });
});
