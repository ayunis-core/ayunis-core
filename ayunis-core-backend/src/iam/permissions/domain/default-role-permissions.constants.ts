import { UserRole } from 'src/iam/users/domain/value-objects/role.object';
import { Permission } from './value-objects/permission.enum';

/**
 * Roles whose permissions org admins configure. ADMIN is intentionally absent:
 * admins implicitly hold every permission and cannot be restricted.
 */
export const CONFIGURABLE_ROLES: ReadonlyArray<UserRole> = [
  UserRole.MANAGER,
  UserRole.USER,
];

export const isConfigurableRole = (role: UserRole): boolean =>
  CONFIGURABLE_ROLES.includes(role);

/**
 * Defaults granted to a role when an org is created (and backfilled onto
 * existing orgs by the CreateRolePermissions, GrantManageRoutines,
 * GrantWorkspacePermissions, GrantRecordingPermissions,
 * GrantInstallMarketplaceSkills and GrantInstallMarketplaceRoutines
 * migrations). Chosen to preserve the pre-RBAC behaviour where any member
 * could manage skills and knowledge bases and install Marketplace skills, and
 * to let every member use routines, including installing them from the
 * Marketplace, and recordings like skills and knowledge bases; team management
 * stays admin-only until an admin grants it. In a workspace, managers may manage the
 * workspace and its members, while users may only use it.
 *
 * Users of new orgs do not manage the organisation's skills, knowledge bases
 * and recordings (AYC-2354); existing orgs kept the grants the backfills gave
 * them.
 *
 * Keep in sync with the backfill VALUES lists in those migrations — a
 * migration cannot import this module.
 */
export const DEFAULT_ROLE_PERMISSIONS: Readonly<
  Record<UserRole, Permission[]>
> = {
  [UserRole.ADMIN]: [],
  [UserRole.MANAGER]: [
    Permission.MANAGE_SKILLS,
    Permission.INSTALL_MARKETPLACE_SKILLS,
    Permission.MANAGE_TEAM_SKILLS,
    Permission.MANAGE_ORG_SKILLS,
    Permission.MANAGE_KNOWLEDGE_BASES,
    Permission.MANAGE_TEAM_KNOWLEDGE_BASES,
    Permission.MANAGE_ORG_KNOWLEDGE_BASES,
    Permission.MANAGE_ROUTINES,
    Permission.INSTALL_MARKETPLACE_ROUTINES,
    Permission.MANAGE_WORKSPACE,
    Permission.MANAGE_WORKSPACE_MEMBERS,
    Permission.MANAGE_RECORDINGS,
    Permission.MANAGE_TEAM_RECORDINGS,
    Permission.MANAGE_ORG_RECORDINGS,
  ],
  [UserRole.USER]: [
    Permission.MANAGE_SKILLS,
    Permission.INSTALL_MARKETPLACE_SKILLS,
    Permission.MANAGE_TEAM_SKILLS,
    Permission.MANAGE_KNOWLEDGE_BASES,
    Permission.MANAGE_TEAM_KNOWLEDGE_BASES,
    Permission.MANAGE_ROUTINES,
    Permission.INSTALL_MARKETPLACE_ROUTINES,
    Permission.MANAGE_RECORDINGS,
    Permission.MANAGE_TEAM_RECORDINGS,
  ],
};
