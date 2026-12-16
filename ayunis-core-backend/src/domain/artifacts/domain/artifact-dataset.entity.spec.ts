import { randomUUID } from 'crypto';
import { ArtifactDataset } from './artifact-dataset.entity';
import {
  ArtifactDatasetTooLargeError,
  InvalidArtifactDatasetError,
} from './artifact-dataset.errors';
import { ARTIFACT_DATASET_LIMITS } from './artifacts.constants';
import { ArtifactDatasetOrigin } from './value-objects/artifact-dataset-origin.enum';

const artifactId = randomUUID();

function rowsOf(count: number, width: number): number[][] {
  return Array.from({ length: count }, (_, row) =>
    Array.from({ length: width }, (_, column) => row * width + column),
  );
}

describe('ArtifactDataset.copy', () => {
  it('pads short rows and cuts long rows to the column count', () => {
    const dataset = ArtifactDataset.copy({
      artifactId,
      name: 'wartezeiten',
      origin: ArtifactDatasetOrigin.UPLOAD,
      columns: ['Standort', 'Monat', 'Minuten'],
      rows: [['Rathaus'], ['Nord', 'Januar', 12, 'überzählig']],
    });

    expect(dataset.rows).toEqual([
      ['Rathaus', null, null],
      ['Nord', 'Januar', 12],
    ]);
    expect(dataset.rowCount).toBe(2);
  });

  it('keeps every value of repeated and blank headers under unique column names', () => {
    const dataset = ArtifactDataset.copy({
      artifactId,
      name: 'haushalt',
      origin: ArtifactDatasetOrigin.UPLOAD,
      columns: ['Betrag', ' ', 'Betrag', 'Column 2'],
      rows: [[100, 'Rathaus', 250, 'Q1']],
    });

    expect(dataset.columns).toEqual([
      'Betrag',
      'Column 2',
      'Betrag 2',
      'Column 2 2',
    ]);
    const columns = dataset.columns ?? [];
    const row = dataset.rows?.[0] ?? [];
    expect(
      Object.fromEntries(columns.map((column, i) => [column, row[i]])),
    ).toEqual({
      Betrag: 100,
      'Column 2': 'Rathaus',
      'Betrag 2': 250,
      'Column 2 2': 'Q1',
    });
  });

  it('rejects inline data above the inline cell limit and points to a data source', () => {
    const copy = () =>
      ArtifactDataset.copy({
        artifactId,
        name: 'kpis',
        origin: ArtifactDatasetOrigin.INLINE,
        columns: ['a', 'b'],
        rows: rowsOf(ARTIFACT_DATASET_LIMITS.maxInlineCells / 2 + 1, 2),
      });

    expect(copy).toThrow(ArtifactDatasetTooLargeError);
    expect(copy).toThrow(/code_execution/);
  });

  it('accepts the same amount of data copied from an upload', () => {
    const dataset = ArtifactDataset.copy({
      artifactId,
      name: 'kpis',
      origin: ArtifactDatasetOrigin.UPLOAD,
      columns: ['a', 'b'],
      rows: rowsOf(ARTIFACT_DATASET_LIMITS.maxInlineCells / 2 + 1, 2),
    });

    expect(dataset.sizeBytes).toBeGreaterThan(0);
  });

  it('rejects an upload above the cell limit before reading its rows', () => {
    expect(() =>
      ArtifactDataset.copy({
        artifactId,
        name: 'export',
        origin: ArtifactDatasetOrigin.UPLOAD,
        columns: ['a', 'b'],
        rows: rowsOf(ARTIFACT_DATASET_LIMITS.maxCells / 2 + 1, 2),
      }),
    ).toThrow(ArtifactDatasetTooLargeError);
  });

  it('rejects an upload above the size limit', () => {
    const longText = 'x'.repeat(ARTIFACT_DATASET_LIMITS.maxBytes / 10);

    expect(() =>
      ArtifactDataset.copy({
        artifactId,
        name: 'freitext',
        origin: ArtifactDatasetOrigin.UPLOAD,
        columns: ['Anmerkung'],
        rows: Array.from({ length: 11 }, () => [longText]),
      }),
    ).toThrow(ArtifactDatasetTooLargeError);
  });

  it.each(['', '1quartal', 'mit leerzeichen', 'a'.repeat(65)])(
    'rejects the name %p',
    (name) => {
      expect(() =>
        ArtifactDataset.copy({
          artifactId,
          name,
          origin: ArtifactDatasetOrigin.INLINE,
          columns: ['a'],
          rows: [],
        }),
      ).toThrow(InvalidArtifactDatasetError);
    },
  );
});
