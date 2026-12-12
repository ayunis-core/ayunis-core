import type { UUID } from 'crypto';

export class GetCreditsConsumedQuery {
  public readonly orgId: UUID;
  public readonly from: Date;
  public readonly until?: Date;

  constructor(params: { orgId: UUID; from: Date; until?: Date }) {
    this.orgId = params.orgId;
    this.from = params.from;
    this.until = params.until;
  }
}
