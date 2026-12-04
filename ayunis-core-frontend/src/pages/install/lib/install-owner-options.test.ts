import { describe, expect, it } from 'vitest';
import type { OwnerOption } from '@/features/resource-ownership';
import type { Workspace } from '@/features/workspaces';
import { installOwnerOptions } from './install-owner-options';

const ownerOptions: OwnerOption[] = [
  { key: 'personal', selection: { ownerType: 'personal' }, label: 'Me' },
  { key: 'org', selection: { ownerType: 'org' }, label: 'Org' },
  {
    key: 'team:sales',
    selection: { ownerType: 'team', teamId: 'sales' },
    label: 'Sales',
  },
];

const workspace = (
  id: string,
  permissions: Workspace['permissions'],
): Pick<Workspace, 'id' | 'name' | 'role' | 'permissions'> => ({
  id,
  name: id,
  role: 'user',
  permissions,
});

const keysOf = (options: { key: string }[]) => options.map(({ key }) => key);

describe('installOwnerOptions', () => {
  it('offers teams and the organisation only to members who may manage skills', () => {
    expect(
      keysOf(
        installOwnerOptions({
          ownerOptions,
          canManageSkills: false,
          workspaces: [],
        }),
      ),
    ).toEqual(['personal']);
    expect(
      keysOf(
        installOwnerOptions({
          ownerOptions,
          canManageSkills: true,
          workspaces: [],
        }),
      ),
    ).toEqual(['personal', 'org', 'team:sales']);
  });

  it('offers only the workspaces the member may manage', () => {
    expect(
      keysOf(
        installOwnerOptions({
          ownerOptions: ownerOptions.slice(0, 1),
          canManageSkills: false,
          workspaces: [
            workspace('council', ['manage_workspace']),
            workspace('read-only', []),
          ],
        }),
      ),
    ).toEqual(['personal', 'workspace:council']);
  });
});
