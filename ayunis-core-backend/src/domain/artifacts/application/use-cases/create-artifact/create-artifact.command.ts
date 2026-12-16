import type { UUID } from 'crypto';
import type { AuthorType } from 'src/domain/artifacts/domain/value-objects/author-type.enum';
import type { ArtifactDatasetBinding } from 'src/domain/artifacts/application/models/artifact-dataset-binding.model';
import { ArtifactType } from 'src/domain/artifacts/domain/value-objects/artifact-type.enum';

export class CreateArtifactCommand {
  readonly threadId: UUID;
  readonly type: ArtifactType;
  readonly title: string;
  readonly content: string;
  readonly authorType: AuthorType;
  readonly letterheadId?: UUID;
  readonly datasets?: readonly ArtifactDatasetBinding[];

  constructor(params: {
    threadId: UUID;
    type?: ArtifactType;
    title: string;
    content: string;
    authorType: AuthorType;
    letterheadId?: UUID;
    datasets?: readonly ArtifactDatasetBinding[];
  }) {
    this.threadId = params.threadId;
    this.type = params.type ?? ArtifactType.DOCUMENT;
    this.title = params.title;
    this.content = params.content;
    this.authorType = params.authorType;
    this.letterheadId = params.letterheadId;
    this.datasets = params.datasets;
  }
}
