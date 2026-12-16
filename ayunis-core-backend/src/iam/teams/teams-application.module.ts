import { FindTeamsByUserIdsAndOrgIdUseCase } from 'src/iam/teams/application/use-cases/find-teams-by-user-ids-and-org-id/find-teams-by-user-ids-and-org-id.use-case';
import { FindTeamsByIdsAndOrgIdUseCase } from 'src/iam/teams/application/use-cases/find-teams-by-ids-and-org-id/find-teams-by-ids-and-org-id.use-case';
import { TeamMemberCreationService } from 'src/iam/teams/application/services/team-member-creation.service';
import { TeamMembersAddedNotifier } from 'src/iam/teams/application/services/team-members-added-notifier.service';
import { NotificationsModule } from 'src/domain/notifications/notifications.module';
import { forwardRef, Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { TeamMembersRepository } from 'src/iam/teams/application/ports/team-members.repository.port';
import { TeamsRepository } from 'src/iam/teams/application/ports/teams.repository.port';
import { AssignUserToTeamsUseCase } from 'src/iam/teams/application/use-cases/assign-user-to-teams/assign-user-to-teams.use-case';
import { AddTeamMemberUseCase } from 'src/iam/teams/application/use-cases/add-team-member/add-team-member.use-case';
import { BulkAddTeamMembersUseCase } from 'src/iam/teams/application/use-cases/bulk-add-team-members/bulk-add-team-members.use-case';
import { CheckUserTeamMembershipUseCase } from 'src/iam/teams/application/use-cases/check-user-team-membership/check-user-team-membership.use-case';
import { CreateTeamUseCase } from 'src/iam/teams/application/use-cases/create-team/create-team.use-case';
import { DeleteTeamUseCase } from 'src/iam/teams/application/use-cases/delete-team/delete-team.use-case';
import { FindAllUserIdsByTeamIdUseCase } from 'src/iam/teams/application/use-cases/find-all-user-ids-by-team-id/find-all-user-ids-by-team-id.use-case';
import { FindAllUserIdsByTeamIdsUseCase } from 'src/iam/teams/application/use-cases/find-all-user-ids-by-team-ids/find-all-user-ids-by-team-ids.use-case';
import { FindTeamsByOrgIdUseCase } from 'src/iam/teams/application/use-cases/find-teams-by-org-id/find-teams-by-org-id.use-case';
import { FindTeamsByUserIdUseCase } from 'src/iam/teams/application/use-cases/find-teams-by-user-id/find-teams-by-user-id.use-case';
import { GetTeamUseCase } from 'src/iam/teams/application/use-cases/get-team/get-team.use-case';
import { ListMyTeamsUseCase } from 'src/iam/teams/application/use-cases/list-my-teams/list-my-teams.use-case';
import { ListTeamMembersUseCase } from 'src/iam/teams/application/use-cases/list-team-members/list-team-members.use-case';
import { ListTeamsUseCase } from 'src/iam/teams/application/use-cases/list-teams/list-teams.use-case';
import { RemoveTeamMemberUseCase } from 'src/iam/teams/application/use-cases/remove-team-member/remove-team-member.use-case';
import { UpdateTeamUseCase } from 'src/iam/teams/application/use-cases/update-team/update-team.use-case';
import { LocalTeamMembersRepository } from 'src/iam/teams/infrastructure/persistence/local/local-team-members.repository';
import { LocalTeamsRepository } from 'src/iam/teams/infrastructure/persistence/local/local-teams.repository';
import { TeamMemberRecord } from 'src/iam/teams/infrastructure/persistence/local/schema/team-member.record';
import { TeamRecord } from 'src/iam/teams/infrastructure/persistence/local/schema/team.record';
import { UsersModule } from 'src/iam/users/users.module';
import { PermissionsModule } from 'src/iam/permissions/permissions.module';
import { TeamAccessService } from 'src/iam/teams/application/services/team-access.service';
import { TeamRolePolicyService } from 'src/iam/teams/application/services/team-role-policy.service';
import { TeamPermissionsGuard } from 'src/iam/teams/application/guards/team-permissions.guard';
import { GetTeamAccessUseCase } from 'src/iam/teams/application/use-cases/get-team-access/get-team-access.use-case';
import { ListManageableTeamsUseCase } from 'src/iam/teams/application/use-cases/list-manageable-teams/list-manageable-teams.use-case';
import { ListMyTeamAccessUseCase } from 'src/iam/teams/application/use-cases/list-my-team-access/list-my-team-access.use-case';
import { UpdateTeamMemberRoleUseCase } from 'src/iam/teams/application/use-cases/update-team-member-role/update-team-member-role.use-case';
import { GetTeamRolePermissionsUseCase } from 'src/iam/teams/application/use-cases/get-team-role-permissions/get-team-role-permissions.use-case';

import { GetCollectiveOwnerAccessUseCase } from 'src/iam/teams/application/use-cases/get-collective-owner-access/get-collective-owner-access.use-case';
import { ListReadableCollectiveOwnersUseCase } from 'src/iam/teams/application/use-cases/list-readable-collective-owners/list-readable-collective-owners.use-case';
import { FindUserIdsOutsideAudienceUseCase } from 'src/iam/teams/application/use-cases/find-user-ids-outside-audience/find-user-ids-outside-audience.use-case';

@Module({
  imports: [
    TypeOrmModule.forFeature([TeamRecord, TeamMemberRecord]),
    forwardRef(() => UsersModule),
    PermissionsModule,
    NotificationsModule,
  ],
  providers: [
    TeamMemberCreationService,
    TeamMembersAddedNotifier,
    TeamAccessService,
    TeamRolePolicyService,
    TeamPermissionsGuard,
    { provide: TeamsRepository, useClass: LocalTeamsRepository },
    { provide: TeamMembersRepository, useClass: LocalTeamMembersRepository },
    CreateTeamUseCase,
    UpdateTeamUseCase,
    DeleteTeamUseCase,
    ListTeamsUseCase,
    ListMyTeamsUseCase,
    GetTeamUseCase,
    ListTeamMembersUseCase,
    AddTeamMemberUseCase,
    BulkAddTeamMembersUseCase,
    RemoveTeamMemberUseCase,
    CheckUserTeamMembershipUseCase,
    FindAllUserIdsByTeamIdUseCase,
    FindAllUserIdsByTeamIdsUseCase,
    FindTeamsByUserIdUseCase,
    FindTeamsByOrgIdUseCase,
    FindTeamsByIdsAndOrgIdUseCase,
    FindTeamsByUserIdsAndOrgIdUseCase,
    AssignUserToTeamsUseCase,
    GetTeamAccessUseCase,
    GetCollectiveOwnerAccessUseCase,
    ListReadableCollectiveOwnersUseCase,
    FindUserIdsOutsideAudienceUseCase,
    ListManageableTeamsUseCase,
    ListMyTeamAccessUseCase,
    UpdateTeamMemberRoleUseCase,
    GetTeamRolePermissionsUseCase,
  ],
  // TeamPermissionsGuard is exported so IamModule can bind it globally.
  exports: [
    TeamPermissionsGuard,
    CreateTeamUseCase,
    UpdateTeamUseCase,
    DeleteTeamUseCase,
    ListTeamsUseCase,
    ListMyTeamsUseCase,
    GetTeamUseCase,
    ListTeamMembersUseCase,
    AddTeamMemberUseCase,
    BulkAddTeamMembersUseCase,
    RemoveTeamMemberUseCase,
    CheckUserTeamMembershipUseCase,
    FindAllUserIdsByTeamIdUseCase,
    FindAllUserIdsByTeamIdsUseCase,
    FindTeamsByUserIdUseCase,
    FindTeamsByOrgIdUseCase,
    FindTeamsByIdsAndOrgIdUseCase,
    FindTeamsByUserIdsAndOrgIdUseCase,
    AssignUserToTeamsUseCase,
    GetTeamAccessUseCase,
    GetCollectiveOwnerAccessUseCase,
    ListReadableCollectiveOwnersUseCase,
    FindUserIdsOutsideAudienceUseCase,
    ListManageableTeamsUseCase,
    ListMyTeamAccessUseCase,
    UpdateTeamMemberRoleUseCase,
    GetTeamRolePermissionsUseCase,
  ],
})
export class TeamsApplicationModule {}
