import { MeResponseDtoRole } from '@ayunis/api-client';
import type { AppPermission, Authorization } from './authorization';

const ALL_SETTINGS = '/admin-settings';
const TEAM_SETTINGS_PERMISSIONS: AppPermission[] = [
  'manage_teams',
  'assign_users_to_teams',
];

/**
 * Settings sections a non-admin may reach if they hold one of the listed
 * permissions. Sections not listed here are admin-only. Extend this as more
 * role permissions map to settings screens. `teamScoped` sections also open for
 * a permission held only through a team role (e.g. a team admin).
 */
export const MANAGER_SETTINGS_SECTIONS: ReadonlyArray<{
  path: string;
  anyOf: AppPermission[];
  teamScoped?: boolean;
}> = [
  {
    path: '/admin-settings/teams',
    anyOf: TEAM_SETTINGS_PERMISSIONS,
    teamScoped: true,
  },
];

/**
 * Section base-paths the current user may access — the one place that answers
 * "may they see this settings screen?", so no caller repeats the admin check.
 * Admins get the settings root, which prefixes every section.
 */
export function allowedSettingsSections(
  authorization: Authorization,
): string[] {
  if (authorization.hasRole(MeResponseDtoRole.admin)) {
    return [ALL_SETTINGS];
  }

  return MANAGER_SETTINGS_SECTIONS.filter((section) =>
    section.teamScoped
      ? authorization.canAnyInSomeTeam(...section.anyOf)
      : authorization.canAny(...section.anyOf),
  ).map((section) => section.path);
}

/** Whether the user may open one team's settings page. */
export function canOpenTeamSettings(
  authorization: Authorization,
  teamId: string,
): boolean {
  return (
    authorization.hasRole(MeResponseDtoRole.admin) ||
    authorization.canAnyInTeam(teamId, ...TEAM_SETTINGS_PERMISSIONS)
  );
}
