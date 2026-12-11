import type {
  TeamResponseDto,
  TeamMemberResponseDto,
  PaginatedTeamMembersResponseDto,
  PermittedLanguageModelResponseDto,
  TeamRolePermissionSetDto,
} from '@/shared/api/schemas';
import { UpdateTeamMemberRoleDtoRole } from '@/shared/api/schemas';

export type TeamDetail = TeamResponseDto;
export type TeamMember = TeamMemberResponseDto;
export type PaginatedTeamMembers = PaginatedTeamMembersResponseDto;
export type TeamPermittedModel = PermittedLanguageModelResponseDto;
export type TeamRole = UpdateTeamMemberRoleDtoRole;
export type TeamRolePermissionSet = TeamRolePermissionSetDto;

export const TEAM_ROLES: readonly TeamRole[] = [
  UpdateTeamMemberRoleDtoRole.user,
  UpdateTeamMemberRoleDtoRole.manager,
  UpdateTeamMemberRoleDtoRole.admin,
];
