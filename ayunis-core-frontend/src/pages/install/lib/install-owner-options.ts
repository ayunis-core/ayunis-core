import {
  ownerKey,
  type CreationOwnerSelection,
  type OwnerOption,
} from '@/features/resource-ownership';
import { getWorkspaceAccess, type Workspace } from '@/features/workspaces';

/**
 * Mirrors the backend: installing for yourself takes only the install right.
 * A team or the organization also takes what creating a skill there takes,
 * including `manage_skills`; a workspace takes `manage_workspace` in it.
 */
export function installOwnerOptions({
  ownerOptions,
  canManageSkills,
  workspaces,
}: {
  ownerOptions: readonly OwnerOption[];
  canManageSkills: boolean;
  workspaces: readonly Pick<
    Workspace,
    'id' | 'name' | 'role' | 'permissions'
  >[];
}): OwnerOption<CreationOwnerSelection>[] {
  const workspaceOptions = workspaces
    .filter((workspace) => getWorkspaceAccess(workspace).canManage)
    .map((workspace) => {
      const selection = {
        ownerType: 'workspace',
        workspaceId: workspace.id,
      } as const;
      return { key: ownerKey(selection), selection, label: workspace.name };
    });
  return [
    ...ownerOptions.filter(
      (option) => canManageSkills || option.selection.ownerType === 'personal',
    ),
    ...workspaceOptions,
  ];
}
