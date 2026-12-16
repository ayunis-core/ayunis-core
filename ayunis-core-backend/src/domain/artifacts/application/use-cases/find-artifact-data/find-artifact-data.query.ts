import type { UUID } from 'crypto';

export class FindArtifactDataQuery {
  readonly artifactId: UUID;
  /** Defaults to the current version. */
  readonly versionNumber?: number;

  constructor(params: { artifactId: UUID; versionNumber?: number }) {
    this.artifactId = params.artifactId;
    this.versionNumber = params.versionNumber;
  }
}
