import type { UUID } from 'crypto';
import type { AuthorType } from 'src/domain/artifacts/domain/value-objects/author-type.enum';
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

  constructor(params: {
    artifactId: UUID;
    edits: ArtifactEdit[];
    authorType: AuthorType;
    expectedVersionNumber?: number;
    expectedType?: ArtifactType;
  }) {
    this.artifactId = params.artifactId;
    this.edits = params.edits;
    this.authorType = params.authorType;
    this.expectedVersionNumber = params.expectedVersionNumber;
    this.expectedType = params.expectedType;
  }
}
