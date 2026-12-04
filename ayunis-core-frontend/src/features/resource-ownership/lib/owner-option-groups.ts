import type {
  CreationOwnerSelection,
  OwnerOption,
} from '@/features/resource-ownership/model/types';

export interface OwnerOptionGroup<
  TSelection extends CreationOwnerSelection = CreationOwnerSelection,
> {
  key: 'personal' | 'orgAndTeams' | 'workspaces';
  options: OwnerOption<TSelection>[];
}

const groupKeyOf = (
  selection: CreationOwnerSelection,
): OwnerOptionGroup['key'] => {
  switch (selection.ownerType) {
    case 'personal':
      return 'personal';
    case 'workspace':
      return 'workspaces';
    case 'team':
    case 'org':
      return 'orgAndTeams';
  }
};

/** Splits owner options into personal, organisation-and-team and workspace ones. */
export function groupOwnerOptions<TSelection extends CreationOwnerSelection>(
  options: readonly OwnerOption<TSelection>[],
): OwnerOptionGroup<TSelection>[] {
  const keys: OwnerOptionGroup['key'][] = [
    'personal',
    'orgAndTeams',
    'workspaces',
  ];
  return keys
    .map((key) => ({
      key,
      options: options.filter((option) => groupKeyOf(option.selection) === key),
    }))
    .filter((group) => group.options.length > 0);
}
