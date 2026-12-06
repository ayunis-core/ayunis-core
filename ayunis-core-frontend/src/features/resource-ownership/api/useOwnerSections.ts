import { useTranslation } from 'react-i18next';
import { useMyTeams } from '@/features/permissions';
import {
  groupByOwner,
  type OwnerSectionOwner,
} from '@/features/resource-ownership/lib/owner-sections';
import type { OwnedResource } from '@/features/resource-ownership/model/types';

/** The items grouped by owner, each group with its heading. */
export function useOwnerSections<T extends OwnedResource & { name: string }>(
  items: readonly T[],
) {
  const { t } = useTranslation('ownership');
  const { teams } = useMyTeams();

  const headingOf = (owner: OwnerSectionOwner): string => {
    switch (owner.ownerType) {
      case 'personal':
        return t('section.personal');
      case 'org':
        return t('section.org');
      case 'team': {
        const team = teams.find(({ id }) => id === owner.teamId);
        return team
          ? t('badge.team', { name: team.name })
          : t('owner.unknownTeam');
      }
    }
  };

  return groupByOwner(items, teams).map((section) => ({
    ...section,
    heading: headingOf(section.owner),
    testIdSuffix: section.key.replace(':', '-'),
  }));
}
