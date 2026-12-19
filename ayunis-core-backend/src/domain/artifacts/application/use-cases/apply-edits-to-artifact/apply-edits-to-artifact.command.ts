import type { UUID } from 'crypto';
import type { AuthorType } from 'src/domain/artifacts/domain/value-objects/author-type.enum';
import type { ArtifactDatasetBinding } from 'src/domain/artifacts/application/models/artifact-dataset-binding.model';
import type { ArtifactType } from 'src/domain/artifacts/domain/value-objects/artifact-type.enum';

export interface ArtifactEdit {
  readonly oldText: string;
  readonly newText: string;
}

export class ApplyEditsToArtifactCommand {
  readonly artifactId: UUID;
  readonly edits: ArtifactEdit[];
  readonly authorType: AuthorType;
  readonly expectedVersionNumber?: number;
  readonly expectedType?: ArtifactType;
  readonly datasets?: readonly ArtifactDatasetBinding[];
  /** Names of datasets to unbind and delete. */
  readonly removeDatasets?: readonly string[];

  constructor(params: {
    artifactId: UUID;
    edits: ArtifactEdit[];
    authorType: AuthorType;
    expectedVersionNumber?: number;
    expectedType?: ArtifactType;
    datasets?: readonly ArtifactDatasetBinding[];
    removeDatasets?: readonly string[];
  }) {
    this.artifactId = params.artifactId;
    this.edits = params.edits;
    this.authorType = params.authorType;
    this.expectedVersionNumber = params.expectedVersionNumber;
    this.expectedType = params.expectedType;
    this.datasets = params.datasets;
    this.removeDatasets = params.removeDatasets;
  }
}
