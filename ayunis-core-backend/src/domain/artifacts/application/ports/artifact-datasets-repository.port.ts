import type { UUID } from 'crypto';
import type { ArtifactDataset } from 'src/domain/artifacts/domain/artifact-dataset.entity';
import type { ArtifactDatasetOrigin } from 'src/domain/artifacts/domain/value-objects/artifact-dataset-origin.enum';
import type { ArtifactDatasetChanges } from 'src/domain/artifacts/application/models/artifact-dataset-binding.model';

/** A dataset without its rows, for limit checks and listings. */
export interface ArtifactDatasetSummary {
  readonly name: string;
  readonly origin: ArtifactDatasetOrigin;
  readonly sizeBytes: number;
}

/**
 * Datasets of an artifact. Callers check access to the artifact first; these
 * methods do not.
 */
export abstract class ArtifactDatasetsRepository {
  abstract findSummaries(artifactId: UUID): Promise<ArtifactDatasetSummary[]>;
  abstract findByNames(
    artifactId: UUID,
    names: readonly string[],
  ): Promise<ArtifactDataset[]>;
  /** Joins the ambient transaction, so it commits with the version it belongs to. */
  abstract applyChanges(
    artifactId: UUID,
    changes: ArtifactDatasetChanges,
  ): Promise<void>;
}
