import { useTranslation } from 'react-i18next';
import { Button } from '@ayunis/ui/components/button';
import {
  DropdownMenu,
  DropdownMenuCheckboxItem,
  DropdownMenuContent,
  DropdownMenuTrigger,
} from '@ayunis/ui/components/dropdown-menu';
import { cn } from '@ayunis/ui/lib/cn';
import { useMyTeams } from '@/features/permissions';
import { FilterIcon } from '@/shared/ui/filter-icon';
import type { OwnerSelection } from '@/features/resource-ownership';
import type { RecordingOwnerFilterOption } from '@/pages/recordings/lib/recording-timeline';

export default function RecordingsOwnerFilter({
  options,
  selected,
  onSelectedChange,
}: Readonly<{
  options: RecordingOwnerFilterOption[];
  selected: ReadonlySet<string>;
  onSelectedChange: (selected: Set<string>) => void;
}>) {
  const { t } = useTranslation('recordings');
  const { t: tOwnership } = useTranslation('ownership');
  const { t: tCommon } = useTranslation('common');
  const isActive = selected.size > 0;
  const label = isActive
    ? tCommon('common.filterActive', { label: t('list.filter') })
    : t('list.filter');
  const { teams } = useMyTeams();

  const labelOf = (owner: OwnerSelection): string => {
    switch (owner.ownerType) {
      case 'personal':
        return tOwnership('section.personal');
      case 'org':
        return tOwnership('section.org');
      case 'team': {
        const team = teams.find(({ id }) => id === owner.teamId);
        return team
          ? tOwnership('badge.team', { name: team.name })
          : tOwnership('owner.unknownTeam');
      }
    }
  };

  const toggle = (key: string, checked: boolean) => {
    const next = new Set(selected);
    if (checked) next.add(key);
    else next.delete(key);
    onSelectedChange(next);
  };

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button
          variant="outline"
          size="icon"
          aria-label={label}
          title={label}
          data-testid="recordings-owner-filter"
          className={cn(isActive && 'text-brand')}
        >
          <FilterIcon active={isActive} />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end">
        {options.map(({ key, owner }) => (
          <DropdownMenuCheckboxItem
            key={key}
            checked={selected.has(key)}
            onCheckedChange={(checked) => toggle(key, checked)}
            // Keeps the menu open so several owners can be picked in a row.
            onSelect={(event) => event.preventDefault()}
            data-testid={`recordings-owner-filter-${key.replace(':', '-')}`}
          >
            {labelOf(owner)}
          </DropdownMenuCheckboxItem>
        ))}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
