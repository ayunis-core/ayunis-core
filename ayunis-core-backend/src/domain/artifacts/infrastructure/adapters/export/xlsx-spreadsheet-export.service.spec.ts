import * as XLSX from 'xlsx';
import * as ExcelJS from 'exceljs';
import type { SpreadsheetExportInput } from 'src/domain/artifacts/application/ports/spreadsheet-export.port';
import {
  isFormulaCell,
  type SpreadsheetGrid,
} from 'src/domain/artifacts/domain/value-objects/spreadsheet-content';
import { XlsxSpreadsheetExportService } from './xlsx-spreadsheet-export.service';

describe('XlsxSpreadsheetExportService', () => {
  let service: XlsxSpreadsheetExportService;

  beforeEach(() => {
    service = new XlsxSpreadsheetExportService();
  });

  function createExportInput(
    grid: SpreadsheetGrid,
    formulaCells = grid.rows.map((row) => row.map(isFormulaCell)),
  ): SpreadsheetExportInput {
    return { grid, formulaCells };
  }

  function exportXlsx(
    grid: SpreadsheetGrid,
    formulaCells?: boolean[][],
  ): Promise<Buffer> {
    return service.exportToXlsx(createExportInput(grid, formulaCells));
  }

  function exportCsv(
    grid: SpreadsheetGrid,
    formulaCells?: boolean[][],
  ): Promise<string> {
    return service.exportToCsv(createExportInput(grid, formulaCells));
  }

  describe('exportToXlsx', () => {
    it('should produce a readable workbook with headers and cells', async () => {
      const buffer = await exportXlsx({
        columns: ['Item', 'Amount'],
        rows: [
          ['Rent', 1200],
          ['Food', 450.5],
        ],
      });

      const workbook = XLSX.read(buffer, { type: 'buffer' });
      const sheet = workbook.Sheets[workbook.SheetNames[0]];
      const parsed = XLSX.utils.sheet_to_json<Record<string, unknown>>(sheet);

      expect(parsed).toEqual([
        { Item: 'Rent', Amount: 1200 },
        { Item: 'Food', Amount: 450.5 },
      ]);
    });

    it('writes numbers, text and Boolean constants with their native types', async () => {
      const buffer = await exportXlsx({
        columns: ['Label', 'Value', 'Approved', 'Closed'],
        rows: [['Total', 42, true, false]],
      });

      const workbook = XLSX.read(buffer, { type: 'buffer' });
      const sheet = workbook.Sheets[workbook.SheetNames[0]];

      expect(sheet.A2.t).toBe('s');
      expect(sheet.A2.v).toBe('Total');
      expect(sheet.B2.t).toBe('n');
      expect(sheet.B2.v).toBe(42);
      expect(sheet.C2).toMatchObject({ t: 'b', v: true });
      expect(sheet.D2).toMatchObject({ t: 'b', v: false });
    });

    it('should leave null cells empty', async () => {
      const buffer = await exportXlsx({
        columns: ['A', 'B'],
        rows: [['x', null]],
      });

      const workbook = XLSX.read(buffer, { type: 'buffer' });
      const sheet = workbook.Sheets[workbook.SheetNames[0]];

      expect(sheet.B2).toBeUndefined();
    });
  });

  describe('formula cells', () => {
    async function readCellFormula(
      buffer: Buffer,
      address: string,
    ): Promise<string | undefined> {
      const workbook = new ExcelJS.Workbook();
      // exceljs types its Buffer parameter as an ArrayBuffer subtype, which
      // Node's generic Buffer no longer satisfies; runtime accepts both.
      await workbook.xlsx.load(buffer as unknown as ArrayBuffer);
      return workbook.getWorksheet(1)?.getCell(address).formula;
    }

    it('should write formula cells as real Excel formulas with cached results', async () => {
      const buffer = await exportXlsx({
        columns: ['Item', 'Amount'],
        rows: [
          ['Rent', 1200],
          ['Food', 450.5],
          ['Total', '=SUM(B2:B3)'],
        ],
      });

      expect(await readCellFormula(buffer, 'B4')).toBe('SUM(B2:B3)');

      const workbook = XLSX.read(buffer, { type: 'buffer' });
      const sheet = workbook.Sheets[workbook.SheetNames[0]];
      expect(sheet.B4.v).toBe(1650.5);
      expect(sheet.B4.t).toBe('n');
    });

    it('should keep formulas unsupported by the evaluator as text', async () => {
      const buffer = await exportXlsx({
        columns: ['A', 'B'],
        rows: [['x', '=XLOOKUP(A2, A2:A5, B2:B5)']],
      });

      const workbook = XLSX.read(buffer, { type: 'buffer' });
      const sheet = workbook.Sheets[workbook.SheetNames[0]];

      expect(await readCellFormula(buffer, 'B2')).toBeUndefined();
      expect(sheet.B2.v).toBe('=XLOOKUP(A2, A2:A5, B2:B5)');
    });

    it.each([
      ['FILTER', '=FILTER(A2:A10,B2:B10>0)'],
      ['SORT', '=SORT(A2:A10)'],
    ])(
      'should keep unsupported %s formulas as text',
      async (_functionName, formula) => {
        const buffer = await exportXlsx({
          columns: ['A'],
          rows: [[formula]],
        });

        const workbook = XLSX.read(buffer, { type: 'buffer' });
        const sheet = workbook.Sheets[workbook.SheetNames[0]];

        expect(await readCellFormula(buffer, 'A2')).toBeUndefined();
        expect(sheet.A2.v).toBe(formula);
      },
    );

    it.each([
      '=HYPERLINK("https://example.com","Open")',
      '=WEBSERVICE("https://example.com")',
      '=SUM(OtherSheet!A1:A2)',
    ])('should keep unsafe formulas as text: %s', async (formula) => {
      const buffer = await exportXlsx({
        columns: ['Value'],
        rows: [[formula]],
      });

      const workbook = XLSX.read(buffer, { type: 'buffer' });
      const sheet = workbook.Sheets[workbook.SheetNames[0]];

      expect(sheet.A2.f).toBeUndefined();
      expect(sheet.A2.v).toBe(formula);
    });

    it('should not rewrite function names inside string literals', async () => {
      const buffer = await exportXlsx({
        columns: ['A'],
        rows: [['=CONCATENATE("use XLOOKUP(", "here")']],
      });

      expect(await readCellFormula(buffer, 'A2')).toBe(
        'CONCATENATE("use XLOOKUP(", "here")',
      );
    });

    it('should request a full recalculation on open', async () => {
      const buffer = await exportXlsx({
        columns: ['A'],
        rows: [['=SUM(A2:A2)']],
      });

      // exceljs does not read calcPr back; SheetJS exposes it on Workbook,
      // but its typings omit CalcPr, hence the structural cast.
      const workbook = XLSX.read(buffer, { type: 'buffer' });
      const wbProps = workbook.Workbook as
        { CalcPr?: { fullCalcOnLoad?: string } } | undefined;
      expect(wbProps?.CalcPr?.fullCalcOnLoad).toBe('1');
    });

    it('should keep an equals sign inside plain text as text', async () => {
      const buffer = await exportXlsx({
        columns: ['Note'],
        rows: [['a = b']],
      });

      const workbook = XLSX.read(buffer, { type: 'buffer' });
      const sheet = workbook.Sheets[workbook.SheetNames[0]];

      expect(sheet.A2.f).toBeUndefined();
      expect(sheet.A2.v).toBe('a = b');
    });

    it('should keep de-anonymized plain text that starts with equals as text', async () => {
      const buffer = await exportXlsx(
        {
          columns: ['Note'],
          rows: [['=SUM(9,9)']],
        },
        [[false]],
      );

      const workbook = XLSX.read(buffer, { type: 'buffer' });
      const sheet = workbook.Sheets[workbook.SheetNames[0]];

      expect(await readCellFormula(buffer, 'A2')).toBeUndefined();
      expect(sheet.A2.v).toBe('=SUM(9,9)');
    });

    it('should cache hash-prefixed formula text instead of treating it as an error', async () => {
      const buffer = await exportXlsx({
        columns: ['Value'],
        rows: [['="#1 seller"']],
      });

      const workbook = XLSX.read(buffer, { type: 'buffer' });
      const sheet = workbook.Sheets[workbook.SheetNames[0]];

      expect(sheet.A2.v).toBe('#1 seller');
    });
  });

  describe('default format', () => {
    async function readWorksheet(buffer: Buffer): Promise<ExcelJS.Worksheet> {
      const workbook = new ExcelJS.Workbook();
      await workbook.xlsx.load(buffer as unknown as ArrayBuffer);
      const sheet = workbook.getWorksheet(1);
      if (!sheet) {
        throw new Error('Exported workbook has no worksheet');
      }
      return sheet;
    }

    it('should size each column to its longest header or cell text', async () => {
      const sheet = await readWorksheet(
        await exportXlsx({
          columns: ['Item', 'Description', 'Approved'],
          rows: [
            ['Rent', 'Monthly office rent', true],
            ['Pump maintenance', 'Annual', false],
          ],
        }),
      );

      expect(sheet.getColumn(1).width).toBe('Pump maintenance'.length + 2);
      expect(sheet.getColumn(2).width).toBe('Monthly office rent'.length + 2);
      expect(sheet.getColumn(3).width).toBe('Approved'.length + 2);
    });

    it('should size formula columns by the computed result, not the formula text', async () => {
      const sheet = await readWorksheet(
        await exportXlsx({
          columns: ['N'],
          rows: [[1], [2], ['=SUM(A2:A3)']],
        }),
      );

      expect(sheet.getColumn(1).width).toBe(3);
    });

    it('should size formula columns by results the file does not cache', async () => {
      const sheet = await readWorksheet(
        await exportXlsx({
          columns: ['N'],
          rows: [['="=a long text result"']],
        }),
      );

      expect(sheet.getColumn(1).width).toBe('=a long text result'.length + 2);
    });

    it('should cap column widths at 60 and wrap only the cells that do not fit', async () => {
      const longText = 'Kanalreinigung '.repeat(6).trim();
      const sheet = await readWorksheet(
        await exportXlsx({
          columns: ['Leistung'],
          rows: [[longText], ['Notdienst']],
        }),
      );

      expect(sheet.getColumn(1).width).toBe(60);
      expect(sheet.getCell('A2').alignment).toEqual({
        vertical: 'top',
        wrapText: true,
      });
      expect(sheet.getCell('A3').alignment).toEqual({ vertical: 'top' });
    });

    it('should wrap multi-line cells and size them by their longest line', async () => {
      const sheet = await readWorksheet(
        await exportXlsx({
          columns: ['Note'],
          rows: [['Line one\nThe longest line\nEnd']],
        }),
      );

      expect(sheet.getColumn(1).width).toBe('The longest line'.length + 2);
      expect(sheet.getCell('A2').alignment).toEqual({
        vertical: 'top',
        wrapText: true,
      });
    });

    it('should export cells with more line breaks than a function call can take as arguments', async () => {
      const sheet = await readWorksheet(
        await exportXlsx({
          columns: ['Note'],
          rows: [['a\n'.repeat(170_000)]],
        }),
      );

      expect(sheet.getColumn(1).width).toBe('Note'.length + 2);
    });

    it('should top-align every cell so cells next to wrapped text start at the top', async () => {
      const sheet = await readWorksheet(
        await exportXlsx({
          columns: ['Pos.', 'Leistung', 'Preis'],
          rows: [[1, 'Zeile 1\nZeile 2', '=1200*2']],
        }),
      );

      for (const address of ['A1', 'B1', 'C1', 'A2', 'C2']) {
        expect(sheet.getCell(address).alignment).toEqual({ vertical: 'top' });
      }
    });

    it('should freeze the header row without bold text or filters', async () => {
      const sheet = await readWorksheet(
        await exportXlsx({
          columns: ['Item', 'Amount'],
          rows: [['Rent', 1200]],
        }),
      );

      expect(sheet.views).toEqual([
        expect.objectContaining({ state: 'frozen', ySplit: 1 }),
      ]);
      expect(sheet.getCell('A1').font?.bold).toBeFalsy();
      expect(sheet.autoFilter).toBeUndefined();
    });
  });

  describe('exportToCsv', () => {
    it('should render headers and rows as CSV', async () => {
      const csv = await exportCsv({
        columns: ['Item', 'Amount'],
        rows: [['Rent', 1200]],
      });

      expect(csv.trim().split('\n')).toEqual(['Item,Amount', 'Rent,1200']);
    });

    it('should quote cells containing commas and double quotes', async () => {
      const csv = await exportCsv({
        columns: ['Name'],
        rows: [['Mustermann, "Max"']],
      });

      const lines = csv.trim().split('\n');
      expect(lines[1]).toBe('"Mustermann, ""Max"""');
    });

    it('should render null cells as empty fields', async () => {
      const csv = await exportCsv({
        columns: ['A', 'B', 'C'],
        rows: [['x', null, 'z']],
      });

      expect(csv.trim().split('\n')[1]).toBe('x,,z');
    });

    it('should preserve typed negative numbers as numeric CSV fields', async () => {
      const csv = await exportCsv({
        columns: ['Expense', 'Balance'],
        rows: [[-1200, -450.5]],
      });

      expect(csv.trim().split('\n')[1]).toBe('-1200,-450.5');
    });

    it('should neutralize formula-like cells in CSV output', async () => {
      const csv = await exportCsv({
        columns: ['Value'],
        rows: [['@cmd']],
      });

      expect(csv.trim().split('\n')[1]).toBe("'@cmd");
    });

    it('should render formula cells as their computed values', async () => {
      const csv = await exportCsv({
        columns: ['Item', 'Amount'],
        rows: [
          ['Rent', 1200],
          ['Food', 450.5],
          ['Total', '=SUM(B2:B3)'],
        ],
      });

      expect(csv.trim().split('\n')[3]).toBe('Total,1650.5');
    });

    it('should render failing formulas as their error code', async () => {
      const csv = await exportCsv({
        columns: ['A'],
        rows: [['=1/0']],
      });

      expect(csv.trim().split('\n')[1]).toBe('#DIV/0!');
    });

    it('should normalize formula floating-point noise like the editor', async () => {
      const csv = await exportCsv({
        columns: ['A', 'B', 'Total'],
        rows: [['0.1', '0.2', '=A2+B2']],
      });

      expect(csv.trim().split('\n')[1]).toBe('0.1,0.2,0.3');
    });
  });
});
