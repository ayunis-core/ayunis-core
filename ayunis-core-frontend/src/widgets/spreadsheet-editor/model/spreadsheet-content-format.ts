import {
  encodeSpreadsheetDraft,
  parseSpreadsheetContentLenient,
  SPREADSHEET_CONTENT_FORMAT,
  type SpreadsheetCell,
} from '@ayunis/spreadsheet-format';

export { SPREADSHEET_CONTENT_FORMAT, type SpreadsheetCell };

export interface SpreadsheetContent {
  columns: string[];
  rows: SpreadsheetCell[][];
}

export interface ParsedSpreadsheetContent {
  data: SpreadsheetContent;
  isValid: boolean;
}

export function parseSpreadsheetContent(raw: string): ParsedSpreadsheetContent {
  const parsed = parseSpreadsheetContentLenient(raw);
  return {
    data: {
      columns: [...parsed.data.columns],
      rows: parsed.data.rows.map((row) => [...row]),
    },
    isValid: parsed.isValid,
  };
}

export function serializeSpreadsheetContent(data: SpreadsheetContent): string {
  return encodeSpreadsheetDraft(data);
}
