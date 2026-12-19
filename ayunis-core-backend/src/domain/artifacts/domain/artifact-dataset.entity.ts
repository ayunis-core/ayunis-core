import type { UUID } from 'crypto';
import { randomUUID } from 'crypto';
import {
  ARTIFACT_DATASET_LIMITS,
  ARTIFACT_DATASET_NAME_PATTERN,
} from 'src/domain/artifacts/domain/artifacts.constants';
import {
  ArtifactDatasetTooLargeError,
  InvalidArtifactDatasetError,
} from 'src/domain/artifacts/domain/artifact-dataset.errors';
import { ArtifactDatasetOrigin } from 'src/domain/artifacts/domain/value-objects/artifact-dataset-origin.enum';
import { uniqueColumnNames } from 'src/domain/artifacts/domain/unique-column-names';

export type ArtifactDatasetCell = string | number | boolean | null;

/**
 * Named data a JSX artifact reads. Uploads and inline data are copied into
 * the dataset; a spreadsheet dataset only links the spreadsheet artifact,
 * whose current values are read when the artifact is viewed. Datasets belong
 * to the artifact, not to a version: a version names the datasets it uses.
 */
export class ArtifactDataset {
  public readonly id: UUID;
  public readonly artifactId: UUID;
  public readonly name: string;
  public readonly origin: ArtifactDatasetOrigin;
  public readonly columns: string[] | null;
  public readonly rows: ArtifactDatasetCell[][] | null;
  /** Null for a link whose spreadsheet was deleted. */
  public readonly spreadsheetArtifactId: UUID | null;
  public readonly rowCount: number | null;
  /** Serialized size of the copied data; 0 for links. */
  public readonly sizeBytes: number;
  public readonly createdAt: Date;
  public readonly updatedAt: Date;

  constructor(params: {
    id?: UUID;
    artifactId: UUID;
    name: string;
    origin: ArtifactDatasetOrigin;
    columns?: string[] | null;
    rows?: ArtifactDatasetCell[][] | null;
    spreadsheetArtifactId?: UUID | null;
    rowCount?: number | null;
    sizeBytes?: number;
    createdAt?: Date;
    updatedAt?: Date;
  }) {
    this.id = params.id ?? randomUUID();
    this.artifactId = params.artifactId;
    this.name = params.name;
    this.origin = params.origin;
    this.columns = params.columns ?? null;
    this.rows = params.rows ?? null;
    this.spreadsheetArtifactId = params.spreadsheetArtifactId ?? null;
    this.rowCount = params.rowCount ?? null;
    this.sizeBytes = params.sizeBytes ?? 0;
    this.createdAt = params.createdAt ?? new Date();
    this.updatedAt = params.updatedAt ?? new Date();
  }

  /**
   * Copies rows into a dataset. Rows are padded or cut to the column count,
   * like spreadsheet content, column names are made unique, and the size
   * limits of the origin apply.
   */
  static copy(params: {
    artifactId: UUID;
    name: string;
    origin: ArtifactDatasetOrigin.UPLOAD | ArtifactDatasetOrigin.INLINE;
    columns: readonly string[];
    rows: readonly (readonly ArtifactDatasetCell[])[];
  }): ArtifactDataset {
    assertValidDatasetName(params.name);
    assertValidColumns(params.name, params.columns);
    const columns = uniqueColumnNames(params.columns);
    const inline = params.origin === ArtifactDatasetOrigin.INLINE;
    assertDatasetCellCount({
      name: params.name,
      inline,
      columnCount: columns.length,
      rowCount: params.rows.length,
    });
    const rows = params.rows.map((row, index) =>
      canonicalRow(params.name, row, index, columns.length),
    );
    const sizeBytes = Buffer.byteLength(JSON.stringify({ columns, rows }));
    assertWithinDatasetLimits({
      name: params.name,
      inline,
      cells: columns.length * rows.length,
      bytes: sizeBytes,
    });
    return new ArtifactDataset({
      artifactId: params.artifactId,
      name: params.name,
      origin: params.origin,
      columns,
      rows,
      rowCount: rows.length,
      sizeBytes,
    });
  }

  static linkSpreadsheet(params: {
    artifactId: UUID;
    name: string;
    spreadsheetArtifactId: UUID;
  }): ArtifactDataset {
    assertValidDatasetName(params.name);
    return new ArtifactDataset({
      artifactId: params.artifactId,
      name: params.name,
      origin: ArtifactDatasetOrigin.SPREADSHEET,
      spreadsheetArtifactId: params.spreadsheetArtifactId,
    });
  }
}

export function assertValidDatasetName(name: string): void {
  if (!ARTIFACT_DATASET_NAME_PATTERN.test(name)) {
    throw new InvalidArtifactDatasetError(
      name,
      'names start with a letter and contain only letters, digits, "_" and "-" (at most 64 characters)',
    );
  }
}

function assertValidColumns(name: string, columns: readonly string[]): void {
  if (columns.length === 0) {
    throw new InvalidArtifactDatasetError(name, 'at least one column needed');
  }
  if (columns.some((column) => typeof column !== 'string')) {
    throw new InvalidArtifactDatasetError(name, 'column names must be text');
  }
}

function canonicalRow(
  name: string,
  row: unknown,
  index: number,
  columnCount: number,
): ArtifactDatasetCell[] {
  if (!Array.isArray(row)) {
    throw new InvalidArtifactDatasetError(name, `row ${index} is not a list`);
  }
  const cells: readonly unknown[] = row;
  return Array.from({ length: columnCount }, (_, column) => {
    const cell = cells[column] ?? null;
    if (!isDatasetCell(cell)) {
      throw new InvalidArtifactDatasetError(
        name,
        `row ${index} contains an invalid cell; cells are text, finite numbers, true/false or null`,
      );
    }
    return cell;
  });
}

function isDatasetCell(value: unknown): value is ArtifactDatasetCell {
  return (
    value === null ||
    typeof value === 'string' ||
    typeof value === 'boolean' ||
    (typeof value === 'number' && Number.isFinite(value))
  );
}

/**
 * The cell limit can be checked before any row is converted, so callers
 * holding a large upload reject it without touching its cells.
 */
export function assertDatasetCellCount(params: {
  name: string;
  inline: boolean;
  columnCount: number;
  rowCount: number;
}): void {
  const cells = params.columnCount * params.rowCount;
  const limits = ARTIFACT_DATASET_LIMITS;
  if (cells > (params.inline ? limits.maxInlineCells : limits.maxCells)) {
    throw new ArtifactDatasetTooLargeError({
      name: params.name,
      inline: params.inline,
      cells,
      bytes: null,
    });
  }
}

function assertWithinDatasetLimits(params: {
  name: string;
  inline: boolean;
  cells: number;
  bytes: number;
}): void {
  const limits = ARTIFACT_DATASET_LIMITS;
  const maxCells = params.inline ? limits.maxInlineCells : limits.maxCells;
  const maxBytes = params.inline ? limits.maxInlineBytes : limits.maxBytes;
  if (params.cells > maxCells || params.bytes > maxBytes) {
    throw new ArtifactDatasetTooLargeError(params);
  }
}
