import type { UUID } from 'crypto';
import { UserRole } from 'src/common/context/role.object';
import type { TeamMember } from './team-member.entity';
import { TeamLastAdminError } from './team-members.errors';

interface TeamRoleChange {
  member: TeamMember;
  /** `null` when the member leaves the team. */
  newRole: UserRole | null;
  actorManagesOrgWide: boolean;
}

/**
 * Whether the change is only allowed while the team has another admin.
 * Organisation-wide member managers may leave a team without admins, because
 * they can always repair it; anyone else could lock the team out.
 */
export function requiresAnotherAdmin(change: TeamRoleChange): boolean {
  const losesAdmin =
    change.member.role === UserRole.ADMIN && change.newRole !== UserRole.ADMIN;
  return losesAdmin && !change.actorManagesOrgWide;
}

/** `adminCount` includes the admin who is about to lose the role. */
export function assertAnotherAdminRemains(
  teamId: UUID,
  adminCount: number,
): void {
  if (adminCount > 1) return;
  throw new TeamLastAdminError(teamId);
}
