import type { UUID } from 'crypto';
import type { ArtifactDatasetCell } from 'src/domain/artifacts/domain/artifact-dataset.entity';
import type { ArtifactDataset } from 'src/domain/artifacts/domain/artifact-dataset.entity';
import type { ArtifactDatasetOrigin } from 'src/domain/artifacts/domain/value-objects/artifact-dataset-origin.enum';

/** Binds data to a JSX artifact under a name, replacing a dataset of that name. */
export type ArtifactDatasetBinding =
  | {
      readonly kind: 'copy';
      readonly name: string;
      readonly origin:
        ArtifactDatasetOrigin.UPLOAD | ArtifactDatasetOrigin.INLINE;
      readonly columns: readonly string[];
      readonly rows: readonly (readonly ArtifactDatasetCell[])[];
    }
  | {
      readonly kind: 'spreadsheet-link';
      readonly name: string;
      readonly spreadsheetArtifactId: UUID;
    };

/** The dataset writes that go with one new version, in its transaction. */
export interface ArtifactDatasetChanges {
  readonly upserts: readonly ArtifactDataset[];
  readonly removals: readonly string[];
}
