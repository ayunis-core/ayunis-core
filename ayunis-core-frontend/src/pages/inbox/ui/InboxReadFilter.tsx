import { useNavigate } from '@tanstack/react-router';
import { useTranslation } from 'react-i18next';
import { Button } from '@ayunis/ui/components/button';
import { cn } from '@ayunis/ui/lib/cn';
import {
  DropdownMenu,
  DropdownMenuCheckboxItem,
  DropdownMenuContent,
  DropdownMenuTrigger,
} from '@ayunis/ui/components/dropdown-menu';
import { FilterIcon } from '@/shared/ui/filter-icon';

interface InboxReadFilterProps {
  showRead: boolean;
}

export function InboxReadFilter({ showRead }: Readonly<InboxReadFilterProps>) {
  const { t } = useTranslation('inbox');
  const { t: tCommon } = useTranslation('common');
  const navigate = useNavigate({ from: '/inbox' });
  const isActive = !showRead;
  const label = isActive
    ? tCommon('common.filterActive', { label: t('filter.read.label') })
    : t('filter.read.label');

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button
          variant="ghost"
          size="icon-xs"
          aria-label={label}
          title={label}
          data-testid="inbox-read-filter"
          className={cn('ml-1 text-muted-foreground', isActive && 'text-brand')}
        >
          <FilterIcon active={isActive} />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="start">
        <DropdownMenuCheckboxItem
          checked={showRead}
          onCheckedChange={(checked) =>
            void navigate({
              search: (prev) => ({
                ...prev,
                showRead: checked || undefined,
                page: undefined,
              }),
            })
          }
          data-testid="inbox-read-filter-show-read"
        >
          {t('filter.read.show')}
        </DropdownMenuCheckboxItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
