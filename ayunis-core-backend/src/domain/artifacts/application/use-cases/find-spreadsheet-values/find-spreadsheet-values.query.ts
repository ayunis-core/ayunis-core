import type { UUID } from 'crypto';

export class FindSpreadsheetValuesQuery {
  readonly artifactId: UUID;

  constructor(params: { artifactId: UUID }) {
    this.artifactId = params.artifactId;
  }
}
