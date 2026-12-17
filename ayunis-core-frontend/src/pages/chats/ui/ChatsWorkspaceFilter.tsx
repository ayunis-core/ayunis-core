import { useNavigate } from '@tanstack/react-router';
import { useTranslation } from 'react-i18next';
import { Button } from '@ayunis/ui/components/button';
import {
  DropdownMenu,
  DropdownMenuCheckboxItem,
  DropdownMenuContent,
  DropdownMenuTrigger,
} from '@ayunis/ui/components/dropdown-menu';
import { cn } from '@ayunis/ui/lib/cn';
import type { Workspace } from '@/features/workspaces';
import { FilterIcon } from '@/shared/ui/filter-icon';

export default function ChatsWorkspaceFilter({
  workspaces,
  selected,
}: Readonly<{
  workspaces: readonly Workspace[];
  selected: readonly string[];
}>) {
  const { t } = useTranslation('chats');
  const { t: tCommon } = useTranslation('common');
  const isActive = selected.length > 0;
  const label = isActive
    ? tCommon('common.filterActive', { label: t('filters.workspaceFilter') })
    : t('filters.workspaceFilter');
  const navigate = useNavigate({ from: '/chats/' });

  const toggle = (workspaceId: string, checked: boolean) => {
    const next = checked
      ? [...selected, workspaceId]
      : selected.filter((id) => id !== workspaceId);
    void navigate({
      search: (prev) => ({
        ...prev,
        workspaceIds: next.length > 0 ? next : undefined,
        page: undefined,
      }),
    });
  };

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button
          variant="outline"
          size="icon"
          aria-label={label}
          title={label}
          data-testid="chats-workspace-filter"
          className={cn(isActive && 'text-brand')}
        >
          <FilterIcon active={isActive} />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="max-h-80 overflow-y-auto">
        {workspaces.map((workspace) => (
          <DropdownMenuCheckboxItem
            key={workspace.id}
            checked={selected.includes(workspace.id)}
            onCheckedChange={(checked) => toggle(workspace.id, checked)}
            // Keeps the menu open so several workspaces can be picked in a row.
            onSelect={(event) => event.preventDefault()}
            data-testid={`chats-workspace-filter-${workspace.id}`}
          >
            {workspace.name}
          </DropdownMenuCheckboxItem>
        ))}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
