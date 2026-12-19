import type { UUID } from 'crypto';

export class FindArtifactImageQuery {
  readonly artifactId: UUID;
  readonly name: string;

  constructor(params: { artifactId: UUID; name: string }) {
    this.artifactId = params.artifactId;
    this.name = params.name;
  }
}
