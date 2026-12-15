import type { UUID } from 'crypto';

export interface ExternalTrainingImportRow {
  readonly email: string;
  /** As written in the file; a row whose text is not a calendar day is skipped. */
  readonly completedOn: string;
}

export class ImportOrgExternalTrainingCommand {
  public readonly orgId: UUID;
  public readonly adminUserId: UUID;
  public readonly rows: readonly ExternalTrainingImportRow[];

  constructor(params: {
    orgId: UUID;
    adminUserId: UUID;
    rows: readonly ExternalTrainingImportRow[];
  }) {
    this.orgId = params.orgId;
    this.adminUserId = params.adminUserId;
    this.rows = params.rows;
  }
}
