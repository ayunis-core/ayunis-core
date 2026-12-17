import type { UUID } from 'crypto';
import type { AuthorType } from 'src/domain/artifacts/domain/value-objects/author-type.enum';
import type { ArtifactDatasetBinding } from 'src/domain/artifacts/application/models/artifact-dataset-binding.model';
import type { ArtifactImageBinding } from 'src/domain/artifacts/application/models/artifact-image-binding.model';
import type { ArtifactType } from 'src/domain/artifacts/domain/value-objects/artifact-type.enum';

export class UpdateArtifactCommand {
  readonly artifactId: UUID;
  readonly content?: string;
  readonly authorType?: AuthorType;
  readonly expectedVersionNumber?: number;
  readonly letterheadId?: UUID | null;
  readonly expectedType?: ArtifactType;
  readonly datasets?: readonly ArtifactDatasetBinding[];
  /** Names of datasets to unbind and delete. */
  readonly removeDatasets?: readonly string[];
  readonly images?: readonly ArtifactImageBinding[];
  /** Names of images to unbind and delete. */
  readonly removeImages?: readonly string[];

  constructor(params: {
    artifactId: UUID;
    content?: string;
    authorType?: AuthorType;
    expectedVersionNumber?: number;
    letterheadId?: UUID | null;
    expectedType?: ArtifactType;
    datasets?: readonly ArtifactDatasetBinding[];
    removeDatasets?: readonly string[];
    images?: readonly ArtifactImageBinding[];
    removeImages?: readonly string[];
  }) {
    this.artifactId = params.artifactId;
    this.content = params.content;
    this.authorType = params.authorType;
    this.expectedVersionNumber = params.expectedVersionNumber;
    this.letterheadId = params.letterheadId;
    this.expectedType = params.expectedType;
    this.datasets = params.datasets;
    this.removeDatasets = params.removeDatasets;
    this.images = params.images;
    this.removeImages = params.removeImages;
  }
}
