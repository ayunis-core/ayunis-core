import type { SpreadsheetGrid } from 'src/domain/artifacts/domain/value-objects/spreadsheet-content';

export interface SpreadsheetExportInput {
  grid: SpreadsheetGrid;
  formulaCells: boolean[][];
}

export abstract class SpreadsheetExportPort {
  abstract exportToXlsx(data: SpreadsheetExportInput): Promise<Buffer>;
  abstract exportToCsv(data: SpreadsheetExportInput): Promise<string>;
}
