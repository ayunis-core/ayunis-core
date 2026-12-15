import { describe, expect, it } from 'vitest';
import { MeResponseDtoRole } from '@ayunis/api-client';
import { createAuthorization } from './authorization';
import {
  allowedSettingsSections,
  canOpenTeamSettings,
} from './settings-access';

describe('allowedSettingsSections', () => {
  it('allows an admin to reach every settings section', () => {
    const authorization = createAuthorization(MeResponseDtoRole.admin);

    expect(allowedSettingsSections(authorization)).toEqual(['/admin-settings']);
  });

  it('allows a manager to reach permission-backed settings sections', () => {
    const authorization = createAuthorization(MeResponseDtoRole.manager, [
      'assign_users_to_teams',
    ]);

    expect(allowedSettingsSections(authorization)).toEqual([
      '/admin-settings/teams',
    ]);
  });

  it('denies a user without a settings permission', () => {
    const authorization = createAuthorization(MeResponseDtoRole.user, [
      'manage_skills',
    ]);

    expect(allowedSettingsSections(authorization)).toEqual([]);
  });

  it('allows a team admin to reach the teams section', () => {
    const authorization = createAuthorization(
      MeResponseDtoRole.user,
      ['manage_skills'],
      [{ id: 'team-id', role: 'admin', permissions: ['manage_teams'] }],
    );

    expect(allowedSettingsSections(authorization)).toEqual([
      '/admin-settings/teams',
    ]);
  });
});

describe('canOpenTeamSettings', () => {
  it('lets an admin open every team', () => {
    const authorization = createAuthorization(MeResponseDtoRole.admin);

    expect(canOpenTeamSettings(authorization, 'team-id')).toBe(true);
  });

  it('lets an org-wide team manager open every team', () => {
    const authorization = createAuthorization(MeResponseDtoRole.manager, [
      'manage_teams',
    ]);

    expect(canOpenTeamSettings(authorization, 'team-id')).toBe(true);
  });

  it('lets a team admin open only their own team', () => {
    const authorization = createAuthorization(
      MeResponseDtoRole.user,
      [],
      [
        {
          id: 'team-id',
          role: 'admin',
          permissions: ['manage_teams', 'assign_users_to_teams'],
        },
      ],
    );

    expect(canOpenTeamSettings(authorization, 'team-id')).toBe(true);
    expect(canOpenTeamSettings(authorization, 'other-team-id')).toBe(false);
  });

  it('keeps a plain team member out of the team page', () => {
    const authorization = createAuthorization(
      MeResponseDtoRole.user,
      ['manage_skills'],
      [{ id: 'team-id', role: 'user', permissions: ['manage_skills'] }],
    );

    expect(canOpenTeamSettings(authorization, 'team-id')).toBe(false);
  });
});
