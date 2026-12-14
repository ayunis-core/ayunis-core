import {
  isFormulaCell,
  parseSpreadsheetContent,
  serializeSpreadsheetContent,
  SpreadsheetFormatError,
  SPREADSHEET_CONTENT_FORMAT,
  type SpreadsheetCell,
  type SpreadsheetContentV1,
  type SpreadsheetGrid,
} from '@ayunis/spreadsheet-format';
import {
  ArtifactContentTooLargeError,
  InvalidSpreadsheetContentError,
} from 'src/domain/artifacts/domain/artifact-content.errors';
import { ARTIFACT_MAX_CONTENT_LENGTH } from 'src/domain/artifacts/domain/artifacts.constants';

export {
  isFormulaCell,
  SPREADSHEET_CONTENT_FORMAT,
  type SpreadsheetCell,
  type SpreadsheetGrid,
};

/**
 * A spreadsheet artifact's content in the `spreadsheet-v1` format shared with
 * the web editor. Parsing validates the stored JSON and keeps ragged rows as
 * stored; serializing validates the grid and pads or truncates every row to
 * the column count.
 */
export class SpreadsheetContent implements SpreadsheetContentV1 {
  readonly format = SPREADSHEET_CONTENT_FORMAT;

  private constructor(
    readonly columns: string[],
    readonly rows: SpreadsheetCell[][],
  ) {}

  static fromGrid(grid: SpreadsheetGrid): SpreadsheetContent {
    return new SpreadsheetContent(grid.columns, grid.rows);
  }

  static parse(raw: string): SpreadsheetContent {
    const { columns, rows } = withSpreadsheetErrors(() =>
      parseSpreadsheetContent(raw),
    );
    return new SpreadsheetContent(columns, rows);
  }

  mapStrings(map: (value: string) => string): SpreadsheetContent {
    return new SpreadsheetContent(
      this.columns.map(map),
      this.rows.map((row) =>
        row.map((cell) => (typeof cell === 'string' ? map(cell) : cell)),
      ),
    );
  }

  serialize(): string {
    const serialized = withSpreadsheetErrors(() =>
      serializeSpreadsheetContent(this),
    );
    if (serialized.length > ARTIFACT_MAX_CONTENT_LENGTH) {
      throw new ArtifactContentTooLargeError(
        serialized.length,
        ARTIFACT_MAX_CONTENT_LENGTH,
      );
    }
    return serialized;
  }
}

function withSpreadsheetErrors<T>(run: () => T): T {
  try {
    return run();
  } catch (error) {
    if (error instanceof SpreadsheetFormatError) {
      throw new InvalidSpreadsheetContentError(error.message);
    }
    throw error;
  }
}
