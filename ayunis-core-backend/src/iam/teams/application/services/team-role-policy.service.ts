import { Injectable, Logger } from '@nestjs/common';
import { UnauthorizedAccessError } from 'src/common/errors/unauthorized-access.error';
import { TeamMembersRepository } from 'src/iam/teams/application/ports/team-members.repository.port';
import type { TeamAccess } from 'src/iam/teams/application/models/team-access.model';
import type { TeamMember } from 'src/iam/teams/domain/team-member.entity';
import {
  assertAnotherAdminRemains,
  requiresAnotherAdmin,
} from 'src/iam/teams/domain/team-last-admin';
import { Permission } from 'src/iam/permissions/domain/value-objects/permission.enum';
import { UserRole } from 'src/common/context/role.object';

/**
 * Who may change team roles or remove team admins. When a team must keep an
 * admin is decided in `domain/team-last-admin.ts`; the count is only loaded
 * when that rule needs it.
 */
@Injectable()
export class TeamRolePolicyService {
  private readonly logger = new Logger(TeamRolePolicyService.name);

  constructor(private readonly teamMembersRepository: TeamMembersRepository) {}

  async assertMayChangeRole(
    access: TeamAccess,
    member: TeamMember,
    role: UserRole,
  ): Promise<void> {
    this.assertMayManageRoles(access, member);
    await this.assertTeamKeepsAdmin(access, member, role);
  }

  async assertMayRemove(access: TeamAccess, member: TeamMember): Promise<void> {
    if (member.role !== UserRole.ADMIN) return;
    this.assertMayManageRoles(access, member);
    await this.assertTeamKeepsAdmin(access, member, null);
  }

  private assertMayManageRoles(access: TeamAccess, member: TeamMember): void {
    if (access.canManageRoles) return;
    this.logger.warn(
      { teamId: member.teamId, userId: member.userId },
      'Team role management denied',
    );
    throw new UnauthorizedAccessError({ teamId: member.teamId });
  }

  private async assertTeamKeepsAdmin(
    access: TeamAccess,
    member: TeamMember,
    newRole: UserRole | null,
  ): Promise<void> {
    const actorManagesOrgWide = access.canOrgWide(
      Permission.ASSIGN_USERS_TO_TEAMS,
    );
    if (!requiresAnotherAdmin({ member, newRole, actorManagesOrgWide })) return;
    const adminCount = await this.teamMembersRepository.countByTeamIdAndRole(
      member.teamId,
      UserRole.ADMIN,
    );
    assertAnotherAdminRemains(member.teamId, adminCount);
  }
}
