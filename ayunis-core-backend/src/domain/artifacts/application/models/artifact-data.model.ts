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

/** The datasets one version of a JSX artifact reads, as its viewer may see them. */
export interface ArtifactData {
  readonly artifactId: UUID;
  readonly versionNumber: number;
  readonly datasets: ArtifactDatasetData[];
}
