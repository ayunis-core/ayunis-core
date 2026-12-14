import type { UUID } from 'crypto';

export class ReindexSourceIfModelChangedCommand {
  readonly sourceId: UUID;
  readonly orgId: UUID;

  constructor(params: { sourceId: UUID; orgId: UUID }) {
    this.sourceId = params.sourceId;
    this.orgId = params.orgId;
  }
}
