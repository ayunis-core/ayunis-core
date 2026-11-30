import {
  isFormulaCell,
  parseSpreadsheetContent as parseSharedSpreadsheetContent,
  serializeSpreadsheetContent as serializeSharedSpreadsheetContent,
  SpreadsheetFormatError,
  SPREADSHEET_CONTENT_FORMAT,
  type SpreadsheetCell,
  type SpreadsheetContentV1,
  type SpreadsheetGrid,
} from '@ayunis/spreadsheet-format';
import {
  ArtifactContentTooLargeError,
  ARTIFACT_MAX_CONTENT_LENGTH,
  InvalidSpreadsheetContentError,
} from 'src/domain/artifacts/application/artifacts.errors';

export {
  isFormulaCell,
  SPREADSHEET_CONTENT_FORMAT,
  type SpreadsheetCell,
  type SpreadsheetContentV1,
  type SpreadsheetGrid,
};

function throwDomainError(error: unknown): never {
  if (error instanceof SpreadsheetFormatError) {
    throw new InvalidSpreadsheetContentError(error.message);
  }
  throw error;
}

export function parseSpreadsheetContent(raw: string): SpreadsheetContentV1 {
  try {
    return parseSharedSpreadsheetContent(raw);
  } catch (error) {
    return throwDomainError(error);
  }
}

export function mapSpreadsheetStrings(
  data: SpreadsheetContentV1,
  map: (value: string) => string,
): SpreadsheetContentV1 {
  return {
    format: data.format,
    columns: data.columns.map(map),
    rows: data.rows.map((row) =>
      row.map((cell) => (typeof cell === 'string' ? map(cell) : cell)),
    ),
  };
}

export function serializeSpreadsheetContent(data: SpreadsheetGrid): string {
  let serialized: string;
  try {
    serialized = serializeSharedSpreadsheetContent(data);
  } catch (error) {
    return throwDomainError(error);
  }
  if (serialized.length > ARTIFACT_MAX_CONTENT_LENGTH) {
    throw new ArtifactContentTooLargeError(
      serialized.length,
      ARTIFACT_MAX_CONTENT_LENGTH,
    );
  }
  return serialized;
}
