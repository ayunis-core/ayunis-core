import { UserRole } from 'src/common/context/role.object';
import type { WorkspaceMember } from './workspace-member.entity';
import { WorkspaceLastAdminError } from './workspaces.errors';

/**
 * A workspace always keeps an admin. Call this before a member is demoted or
 * removed, with the number of admins including that member.
 */
export function assertAnotherAdminRemains(
  member: WorkspaceMember,
  adminCount: number,
): void {
  if (member.role !== UserRole.ADMIN) return;
  if (adminCount > 1) return;
  throw new WorkspaceLastAdminError(member.workspaceId);
}
