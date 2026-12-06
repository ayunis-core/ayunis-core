import { Badge } from '@ayunis/ui/components/badge';
import { useTranslation } from 'react-i18next';
import { useMyTeams } from '@/features/permissions';
import type { OwnedResource } from '@/features/resource-ownership/model/types';

/**
 * Names the team or organization owning a resource. Personal ones get a badge
 * only with `showPersonal`, for lists that mix them with shared ones.
 */
export function OwnerBadge({
  resource,
  showPersonal = false,
  className,
  testId,
}: Readonly<{
  resource: OwnedResource;
  showPersonal?: boolean;
  className?: string;
  testId?: string;
}>) {
  const { t } = useTranslation('ownership');
  const { teams } = useMyTeams();

  const badge = (ownerType: OwnedResource['ownerType'], label: string) => (
    <Badge
      variant="secondary"
      className={className}
      data-testid={testId}
      data-owner-type={ownerType}
    >
      {label}
    </Badge>
  );

  switch (resource.ownerType) {
    case 'personal':
      return showPersonal ? badge('personal', t('section.personal')) : null;
    case 'org':
      return badge('org', t('owner.org'));
    case 'team': {
      const team = teams.find(({ id }) => id === resource.teamId);
      return badge(
        'team',
        team ? t('badge.team', { name: team.name }) : t('owner.unknownTeam'),
      );
    }
    case 'workspace':
      return null;
  }
}
