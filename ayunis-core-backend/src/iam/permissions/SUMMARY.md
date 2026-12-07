# Permissions

Per-organization **role → permission** grants (fine-grained RBAC on top of the
`UserRole` enum). Admins implicitly hold every permission; `MANAGER` and `USER`
hold whatever an org admin grants them.

## Model

- `Permission` — hardcoded enum of assignable capabilities, currently:
  `manage_teams`, `assign_users_to_teams`, `manage_skills`,
  `install_marketplace_skills`, `manage_team_skills`, `manage_org_skills`, `manage_knowledge_bases`,
  `manage_team_knowledge_bases`, `manage_org_knowledge_bases`,
  `manage_routines`, `install_marketplace_routines`, `manage_workspace`,
  `manage_workspace_members`,
  `manage_recordings`, `manage_team_recordings`, `manage_org_recordings`.
  Installing a Marketplace skill needs only `install_marketplace_skills`, not
  `manage_skills`; installing a Marketplace routine needs both
  `manage_routines` (route guard) and `install_marketplace_routines` (checked
  by the routines module's install use case). `manage_team_skills` /
  `manage_team_knowledge_bases` (for teams the member belongs to) and
  `manage_org_skills` / `manage_org_knowledge_bases` decide who may create and
  manage team- and org-owned skills and knowledge bases. They were the
  `share_*_with_teams` / `share_*_with_org` permissions of the removed sharing
  feature; the `RenameSharePermissionsToManage` migration renamed them in
  place (AYC-2354).
  `manage_workspace` and `manage_workspace_members` are workspace-scoped:
  they are read for the role a member holds inside a workspace, never for
  their org role (see the workspaces module).
  This is the source of truth
  for what a role can be granted.
  How the settings UI labels, groups and orders these is purely a display
  concern and lives in the frontend, keyed on the enum — the API returns grants
  only.
- `RolePermission` — `{ id, orgId, role, permission }`, one row per granted
  (org, role, permission) with `UNIQUE(orgId, role, permission)`. **Row exists =
  granted.**
- `CONFIGURABLE_ROLES` = `[MANAGER, USER]` — the only roles that can be
  configured. `ADMIN` is intentionally excluded (implicit-all, never persisted).
- `DEFAULT_ROLE_PERMISSIONS` — defaults granted on org creation. Chosen to
  preserve pre-RBAC behaviour (all skill + knowledge-base permissions,
  `install_marketplace_skills`, `manage_routines`,
  `install_marketplace_routines` and the three recording permissions for both
  MANAGER and USER; teams stay admin-only), except that USER does not get
  `manage_org_skills`, `manage_org_knowledge_bases` and
  `manage_org_recordings`: in new orgs only managers and admins manage
  organisation-owned skills, knowledge bases and recordings (AYC-2354;
  existing orgs keep their grants). In a
  workspace, MANAGER gets `manage_workspace` and `manage_workspace_members`,
  USER neither. **Kept in sync with the backfill VALUES lists in the
  `CreateRolePermissions`, `GrantManageRoutines`, `GrantWorkspacePermissions`
  and `GrantRecordingPermissions` migrations.** The `GrantInstallMarketplaceSkills`
  and `GrantInstallMarketplaceRoutines` migrations derive their grants from
  `manage_skills` and `manage_routines` instead.

## Enforcement

`@RequirePermission(Permission.X)` + `PermissionsGuard` (both live in the
**authorization** module, guard bound globally by `IamModule`). The guard reads
the required permissions from route metadata and calls `HasPermissionUseCase`,
which short-circuits to `true` for `ADMIN` and otherwise checks
`RolePermissionsRepository.existsForRole`. The decorator is variadic —
`@RequirePermission(A, B)` grants access to holders of *any* of the listed
permissions, used for reads a holder of either permission needs (e.g. the team
reads, reachable with `MANAGE_TEAMS` or `ASSIGN_USERS_TO_TEAMS`).
When the required permission depends on request data, the route declares the
any-of set and the use case checks the exact one with `HasPermissionUseCase`
(e.g. the teams module's `GetCollectiveOwnerAccessUseCase`, which picks the
team or org permission from the resource's owner).

## Seeding

- New orgs: `CreateOrgUseCase` awaits `SeedDefaultRolePermissionsUseCase`, which
  grants `DEFAULT_ROLE_PERMISSIONS` to every configurable role in a single
  `setForRoles` transaction. `setForRoles` joins an ambient transaction when
  called during registration and opens its own transaction for standalone
  calls. Inline rather than an `org.created` listener:
  an org without a grant matrix leaves every non-admin with no permissions, so a
  failure must fail org creation instead of being logged and swallowed.
- Existing orgs: backfilled by the `CreateRolePermissions` migration so no
  member silently loses skill/knowledge-base access, and by the
  `GrantManageRoutines` migration, which grants `manage_routines` to MANAGER
  and USER in every org that existed before the permission, and by the
  `GrantWorkspacePermissions` migration, which grants both workspace
  permissions to MANAGER, by the `GrantRecordingPermissions` migration,
  which grants the three recording permissions to MANAGER and USER, and by the
  `GrantInstallMarketplaceSkills` migration, which grants
  `install_marketplace_skills` to every role that held `manage_skills`, since
  installing required it before, and by the `GrantInstallMarketplaceRoutines`
  migration, which grants `install_marketplace_routines` to every role that
  holds `manage_routines`.

## Management

Admin-only `RolePermissionsController` (`role-permissions`, `@Roles(ADMIN)`):
`GET /role-permissions` returns the per-role grants (admin omitted);
`PUT /role-permissions/:role` replaces a role's set. Validation: at least one
permission required (`ArrayMinSize(1)`) and `ADMIN` is rejected as not
configurable (`RoleNotConfigurableError`). Writes are transactional: both
`setForRole` and `setForRoles` delete then insert in one transaction, so seeding
a new org's whole matrix cannot half-succeed.

Any authenticated user can read **their own** effective permissions via
`MyPermissionsController` (`GET /permissions/me`, no role gate) →
`GetMyPermissionsUseCase` (admin ⇒ all permissions, otherwise the caller's
role grants). The frontend uses this to hide controls the user cannot use.

## Layout

Standard hexagonal: `domain/` (`RolePermission` entity, `Permission` enum,
`default-role-permissions.constants`), `application/`
(repository port, use-cases, errors), `infrastructure/`
(local TypeORM record + mapper + repository), `presenters/http/` (admin
`RolePermissionsController`, non-admin `MyPermissionsController`, and DTOs).
Three use cases are exported: `HasPermissionUseCase` for the
`PermissionsGuard`, `SeedDefaultRolePermissionsUseCase` for org creation, and
`GetMyPermissionsUseCase`, which the teams and workspaces modules use to
resolve what a team or workspace role grants (both reuse the org matrix rows).
