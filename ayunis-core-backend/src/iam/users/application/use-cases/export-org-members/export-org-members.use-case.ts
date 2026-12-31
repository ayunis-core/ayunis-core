import { Injectable, Logger } from '@nestjs/common';
import { HandleUnexpectedErrors } from 'src/common/decorators/handle-unexpected-errors.decorator';
import { ContextService } from 'src/common/context/services/context.service';
import { getRequiredUserContext } from 'src/common/context/required-context';
import { UnauthorizedAccessError } from 'src/common/errors/unauthorized-access.error';
import { convertCSVToString } from 'src/common/util/csv';
import {
  OrgMembersExportRepository,
  OrgMembersExportRow,
} from 'src/iam/users/application/ports/org-members-export.repository.port';
import { UserUnexpectedError } from 'src/iam/users/application/users.errors';
import { UserRole } from 'src/common/context/role.object';
import { isInviteExpired } from 'src/iam/invites/domain/invite-expiry';

const CSV_HEADERS = ['Name', 'E-Mail', 'Rolle', 'Teams', 'Status'];

// German Excel only splits a double-clicked CSV at its list separator, `;`.
const CSV_DELIMITER = ';';

/**
 * A `Record` over the enum so a new role is a compile error here rather than
 * an empty cell in the admin's staff reconciliation.
 */
const ROLE_LABELS: Record<UserRole, string> = {
  [UserRole.ADMIN]: 'Administrator',
  [UserRole.MANAGER]: 'Manager',
  [UserRole.USER]: 'Benutzer',
};

/**
 * Members and open invitations of the admin's organization as a CSV file with
 * one row per email address, for matching against an internal staff list.
 */
@Injectable()
export class ExportOrgMembersUseCase {
  private readonly logger = new Logger(ExportOrgMembersUseCase.name);

  constructor(
    private readonly repository: OrgMembersExportRepository,
    private readonly contextService: ContextService,
  ) {}

  @HandleUnexpectedErrors(UserUnexpectedError)
  async execute(): Promise<string> {
    const { orgId, role } = getRequiredUserContext(this.contextService);
    if (role !== UserRole.ADMIN) {
      throw new UnauthorizedAccessError({ orgId });
    }
    this.logger.log({ orgId }, 'Exporting org members and invites');

    const rows = await this.repository.findMembersAndOpenInvites(orgId);
    const now = new Date();

    const csv = convertCSVToString(
      {
        headers: CSV_HEADERS,
        rows: rows.map((row) => toCsvRow(row, now)),
      },
      { escapeFormulae: true, delimiter: CSV_DELIMITER },
    );
    // Windows Excel uses the BOM to recognize UTF-8 names and umlauts.
    return '\uFEFF' + csv;
  }
}

function toCsvRow(row: OrgMembersExportRow, now: Date): string[] {
  return [
    row.kind === 'member' ? row.name : '',
    row.email,
    ROLE_LABELS[row.role],
    row.teams.join(', '),
    statusLabel(row, now),
  ];
}

function statusLabel(row: OrgMembersExportRow, now: Date): string {
  if (row.kind === 'member') {
    return row.isLocked ? 'Gesperrt' : 'Aktiv';
  }
  return isInviteExpired(row.expiresAt, now)
    ? 'Einladung abgelaufen'
    : 'Eingeladen';
}
