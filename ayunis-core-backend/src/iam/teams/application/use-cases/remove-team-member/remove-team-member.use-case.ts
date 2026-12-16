import { UnexpectedTeamMemberError } from 'src/iam/teams/application/team-members.errors';
import { HandleUnexpectedErrors } from 'src/common/decorators/handle-unexpected-errors.decorator';
import { Injectable, Logger } from '@nestjs/common';
import type { UUID } from 'crypto';
import { TeamsRepository } from 'src/iam/teams/application/ports/teams.repository.port';
import { TeamMembersRepository } from 'src/iam/teams/application/ports/team-members.repository.port';
import { RemoveTeamMemberCommand } from './remove-team-member.command';
import { TeamNotFoundError } from 'src/iam/teams/application/teams.errors';
import { TeamMemberNotFoundError } from 'src/iam/teams/application/team-members.errors';
import { ContextService } from 'src/common/context/services/context.service';
import { Transactional } from '@nestjs-cls/transactional';
import {
  getRequiredOrgId,
  getRequiredUserContext,
} from 'src/common/context/required-context';
import { TeamAccessService } from 'src/iam/teams/application/services/team-access.service';
import { TeamRolePolicyService } from 'src/iam/teams/application/services/team-role-policy.service';
import type { TeamMember } from 'src/iam/teams/domain/team-member.entity';
import { DeleteTeamNotificationsCommand } from 'src/domain/notifications/application/use-cases/delete-team-notifications/delete-team-notifications.command';
import { DeleteTeamNotificationsUseCase } from 'src/domain/notifications/application/use-cases/delete-team-notifications/delete-team-notifications.use-case';

@Injectable()
export class RemoveTeamMemberUseCase {
  private readonly logger = new Logger(RemoveTeamMemberUseCase.name);

  constructor(
    private readonly teamsRepository: TeamsRepository,
    private readonly teamMembersRepository: TeamMembersRepository,
    private readonly contextService: ContextService,
    private readonly teamAccessService: TeamAccessService,
    private readonly teamRolePolicy: TeamRolePolicyService,
    private readonly deleteTeamNotifications: DeleteTeamNotificationsUseCase,
  ) {}

  @HandleUnexpectedErrors(UnexpectedTeamMemberError)
  async execute(command: RemoveTeamMemberCommand): Promise<void> {
    const orgId = getRequiredOrgId(this.contextService, command.orgId);

    this.logger.log(
      {
        teamId: command.teamId,
        userId: command.userId,
        orgId,
      },
      'execute',
    );

    await this.removeMember(command, orgId);
    await this.deleteNotifications(command.teamId, command.userId);
  }

  // Best effort and after the commit: the membership is already gone, and a
  // notification that cannot be deleted must not fail or undo that.
  private async deleteNotifications(teamId: UUID, userId: UUID): Promise<void> {
    try {
      await this.deleteTeamNotifications.execute(
        new DeleteTeamNotificationsCommand({ userId, teamId }),
      );
    } catch (error) {
      this.logger.error(
        { teamId, userId, err: error as Error },
        "Could not delete the former member's team notifications",
      );
    }
  }

  @Transactional()
  private async removeMember(
    command: RemoveTeamMemberCommand,
    orgId: UUID,
  ): Promise<void> {
    await this.assertTeamBelongsToOrg(command.teamId, orgId);
    const member = await this.getMember(command.teamId, command.userId);
    // A target orgId marks the super-admin route, authorized by its system
    // role rather than by membership in the team.
    if (!command.orgId) {
      await this.assertMayRemove(member);
    }
    // Shared-agent thread history is retained; access is denied after removal.
    await this.teamMembersRepository.deleteByTeamIdAndUserId(
      command.teamId,
      command.userId,
    );
    this.logger.debug(
      { teamId: command.teamId, userId: command.userId },
      'Team member removed successfully',
    );
  }

  private async assertTeamBelongsToOrg(
    teamId: UUID,
    orgId: UUID,
  ): Promise<void> {
    const team = await this.teamsRepository.findById(teamId);
    if (!team) {
      this.logger.error({ teamId }, 'Team not found');
      throw new TeamNotFoundError(teamId);
    }
    if (team.orgId !== orgId) {
      this.logger.error(
        { teamId, teamOrgId: team.orgId, requestOrgId: orgId },
        'Team does not belong to organization',
      );
      throw new TeamNotFoundError(teamId);
    }
  }

  private async getMember(teamId: UUID, userId: UUID): Promise<TeamMember> {
    const member = await this.teamMembersRepository.findByTeamIdAndUserId(
      teamId,
      userId,
    );
    if (member) return member;
    this.logger.error({ teamId, userId }, 'User is not a team member');
    throw new TeamMemberNotFoundError(teamId, userId);
  }

  private async assertMayRemove(member: TeamMember): Promise<void> {
    const access = await this.teamAccessService.forTeam(
      getRequiredUserContext(this.contextService),
      member.teamId,
    );
    await this.teamRolePolicy.assertMayRemove(access, member);
  }
}
