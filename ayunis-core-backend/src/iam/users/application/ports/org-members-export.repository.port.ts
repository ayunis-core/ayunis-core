import type { UUID } from 'crypto';
import type { UserRole } from 'src/common/context/role.object';

export interface OrgMemberExportRow {
  kind: 'member';
  name: string;
  email: string;
  role: UserRole;
  teams: string[];
  isLocked: boolean;
}

export interface OrgInviteExportRow {
  kind: 'invite';
  email: string;
  role: UserRole;
  teams: string[];
  expiresAt: Date;
}

export type OrgMembersExportRow = OrgMemberExportRow | OrgInviteExportRow;

export abstract class OrgMembersExportRepository {
  /**
   * Every member of the organization, then every invitation nobody has
   * accepted yet, without invitations whose address already belongs to a
   * member.
   */
  abstract findMembersAndOpenInvites(
    orgId: UUID,
  ): Promise<OrgMembersExportRow[]>;
}
