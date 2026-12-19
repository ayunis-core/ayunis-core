import type { ErrorMetadata } from 'src/common/errors/base.error';
import { ApplicationError } from 'src/common/errors/base.error';
import { ARTIFACT_DATASET_LIMITS } from 'src/domain/artifacts/domain/artifacts.constants';

export enum ArtifactDatasetErrorCode {
  ARTIFACT_DATASET_INVALID = 'ARTIFACT_DATASET_INVALID',
  ARTIFACT_DATASET_TOO_LARGE = 'ARTIFACT_DATASET_TOO_LARGE',
  ARTIFACT_DATASETS_LIMIT_EXCEEDED = 'ARTIFACT_DATASETS_LIMIT_EXCEEDED',
}

const formatMegabytes = (bytes: number): string =>
  `${(bytes / 1_000_000).toFixed(1)} MB`;

export class InvalidArtifactDatasetError extends ApplicationError {
  constructor(name: string, reason: string, metadata?: ErrorMetadata) {
    super(
      `Dataset "${name}": ${reason}`,
      ArtifactDatasetErrorCode.ARTIFACT_DATASET_INVALID,
      400,
      { datasetName: name, ...metadata },
    );
  }
}

export class ArtifactDatasetTooLargeError extends ApplicationError {
  constructor(params: {
    name: string;
    inline: boolean;
    cells: number;
    /** Null when the cell count alone already exceeds the limit. */
    bytes: number | null;
  }) {
    const { name, inline, cells, bytes } = params;
    const limits = ARTIFACT_DATASET_LIMITS;
    let size = '';
    if (bytes !== null) {
      size = inline ? ` (${bytes} bytes)` : ` (${formatMegabytes(bytes)})`;
    }
    const message = inline
      ? `Dataset "${name}" has ${cells} cells${size}, but data written inline is limited to ${limits.maxInlineCells} cells and ${limits.maxInlineBytes} bytes. ` +
        'Write larger data to a CSV file with code_execution and bind the resulting data source instead.'
      : `Dataset "${name}" has ${cells} cells${size}, but a dataset is limited to ${limits.maxCells} cells and ${formatMegabytes(limits.maxBytes)}. ` +
        'Aggregate or filter the data first, for example with code_execution (group by month or location, keep only the columns the dashboard shows), and bind the smaller result.';
    super(message, ArtifactDatasetErrorCode.ARTIFACT_DATASET_TOO_LARGE, 400, {
      datasetName: name,
      inline,
      cells,
      bytes,
    });
  }
}

export class ArtifactDatasetsLimitExceededError extends ApplicationError {
  constructor(params: { datasetCount: number; totalBytes: number }) {
    const { datasetCount, totalBytes } = params;
    const limits = ARTIFACT_DATASET_LIMITS;
    super(
      `The artifact would hold ${datasetCount} datasets with ${formatMegabytes(totalBytes)} of copied data, but an artifact is limited to ${limits.maxDatasets} datasets and ${formatMegabytes(limits.maxTotalBytes)}. ` +
        'Remove datasets the component no longer uses, or aggregate the data into fewer, smaller datasets.',
      ArtifactDatasetErrorCode.ARTIFACT_DATASETS_LIMIT_EXCEEDED,
      400,
      { datasetCount, totalBytes },
    );
  }
}
