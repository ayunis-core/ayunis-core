import type { UUID } from 'crypto';
import type { AuthorType } from 'src/domain/artifacts/domain/value-objects/author-type.enum';
import type { ArtifactType } from 'src/domain/artifacts/domain/value-objects/artifact-type.enum';

export class UpdateArtifactCommand {
  readonly artifactId: UUID;
  readonly content?: string;
  readonly authorType?: AuthorType;
  readonly expectedVersionNumber?: number;
  readonly letterheadId?: UUID | null;
  readonly expectedType?: ArtifactType;

  constructor(params: {
    artifactId: UUID;
    content?: string;
    authorType?: AuthorType;
    expectedVersionNumber?: number;
    letterheadId?: UUID | null;
    expectedType?: ArtifactType;
  }) {
    this.artifactId = params.artifactId;
    this.content = params.content;
    this.authorType = params.authorType;
    this.expectedVersionNumber = params.expectedVersionNumber;
    this.letterheadId = params.letterheadId;
    this.expectedType = params.expectedType;
  }
}
