import type { UUID } from 'crypto';
import type { ArtifactDatasetCell } from 'src/domain/artifacts/domain/artifact-dataset.entity';
import type { ArtifactDatasetOrigin } from 'src/domain/artifacts/domain/value-objects/artifact-dataset-origin.enum';

export enum ArtifactDatasetStatus {
  AVAILABLE = 'available',
  UNAVAILABLE = 'unavailable',
}

export type ArtifactDatasetData =
  | {
      readonly name: string;
      readonly origin: ArtifactDatasetOrigin;
      readonly status: ArtifactDatasetStatus.AVAILABLE;
      readonly columns: string[];
      readonly rows: ArtifactDatasetCell[][];
    }
  | {
      readonly name: string;
      /** Null when the dataset was removed after the requested version. */
      readonly origin: ArtifactDatasetOrigin | null;
      readonly status: ArtifactDatasetStatus.UNAVAILABLE;
    };

/** An image a deck holds; its ID changes when the name is bound to another image. */
export interface ArtifactImageData {
  readonly id: UUID;
  readonly name: string;
  readonly contentType: string;
  readonly sizeBytes: number;
}

/**
 * What one version of a JSX artifact or a deck reads, as its viewer may see
 * it: the version's datasets, and for a deck the images it holds. Images
 * belong to the deck, not to a version.
 */
export interface ArtifactData {
  readonly artifactId: UUID;
  readonly versionNumber: number;
  readonly datasets: ArtifactDatasetData[];
  readonly images: ArtifactImageData[];
}
