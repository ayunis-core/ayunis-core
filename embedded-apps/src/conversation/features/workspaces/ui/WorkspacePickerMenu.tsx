import { useTranslation } from 'react-i18next';
import { Check } from 'lucide-react';
import { DropdownMenuItem } from '@ayunis/ui/components/dropdown-menu';
import { WorkspaceIcon } from '@/conversation/features/workspaces/ui/WorkspaceIcon';
import type { ChatWorkspace } from '@/conversation/shared/model/chat-workspace.ts';

interface WorkspacePickerMenuProps<W extends ChatWorkspace> {
  workspaces: readonly W[];
  selectedWorkspaceId?: string | null;
  onSelect: (workspace: W) => void;
}

/**
 * The list body shared by every "pick a workspace" menu (sidebar chat menu,
 * new-chat picker). Callers own the surrounding DropdownMenu and any extra
 * items such as "new workspace".
 */
export function WorkspacePickerMenu<W extends ChatWorkspace>({
  workspaces,
  selectedWorkspaceId,
  onSelect,
}: Readonly<WorkspacePickerMenuProps<W>>) {
  const { t } = useTranslation('workspaces');

  if (workspaces.length === 0) {
    return (
      <div className="px-2 py-1.5 text-sm text-muted-foreground">
        {t('picker.empty')}
      </div>
    );
  }

  return (
    <div className="max-h-72 overflow-y-auto">
      {workspaces.map((workspace) => (
        <DropdownMenuItem
          key={workspace.id}
          onClick={() => onSelect(workspace)}
          data-testid={`workspace-picker-item-${workspace.id}`}
        >
          <WorkspaceIcon
            icon={workspace.icon}
            color={workspace.color}
            variant="plain"
          />
          <span className="truncate">{workspace.name}</span>
          {selectedWorkspaceId === workspace.id && (
            <Check className="ml-auto size-4" />
          )}
        </DropdownMenuItem>
      ))}
    </div>
  );
}
