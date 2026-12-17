import type { UUID } from 'crypto';
import type { AuthorType } from 'src/domain/artifacts/domain/value-objects/author-type.enum';
import type { ArtifactDatasetBinding } from 'src/domain/artifacts/application/models/artifact-dataset-binding.model';
import type { DeckSlideOperation } from 'src/domain/artifacts/domain/value-objects/deck-content';

export class ApplyDeckOperationsCommand {
  readonly artifactId: UUID;
  readonly operations: readonly DeckSlideOperation[];
  readonly authorType: AuthorType;
  readonly expectedVersionNumber: number;
  readonly datasets?: readonly ArtifactDatasetBinding[];
  /** Names of datasets to unbind and delete. */
  readonly removeDatasets?: readonly string[];

  constructor(params: {
    artifactId: UUID;
    operations: readonly DeckSlideOperation[];
    authorType: AuthorType;
    expectedVersionNumber: number;
    datasets?: readonly ArtifactDatasetBinding[];
    removeDatasets?: readonly string[];
  }) {
    this.artifactId = params.artifactId;
    this.operations = params.operations;
    this.authorType = params.authorType;
    this.expectedVersionNumber = params.expectedVersionNumber;
    this.datasets = params.datasets;
    this.removeDatasets = params.removeDatasets;
  }
}
