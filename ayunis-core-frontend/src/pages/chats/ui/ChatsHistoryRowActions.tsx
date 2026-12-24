import { useTranslation } from 'react-i18next';
import { FolderOpen } from 'lucide-react';
import type { GetThreadsResponseDtoItem } from '@ayunis/api-client/schemas';
import { Button } from '@ayunis/ui/components/button';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuTrigger,
} from '@ayunis/ui/components/dropdown-menu';
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from '@ayunis/ui/components/tooltip';
import { WorkspacePickerMenuWithCreate } from '@/widgets/workspace-picker-menu';
import { useDropdownDialogTransition } from '@/shared/hooks/useDropdownDialogTransition';
import { PinButton } from '@/shared/ui/pin-button';
import type { ChatsRowActions } from '@/pages/chats/hooks/useChatsRowActions';

/** Pins or unpins a history row's chat. */
export function HistoryPinButton({
  favorites,
  threadId,
}: Readonly<{ favorites: ChatsRowActions['favorites']; threadId: string }>) {
  const { t } = useTranslation('chats');
  return (
    <PinButton
      isPinned={favorites.isFavorite(threadId)}
      pinLabel={t('card.pin')}
      unpinLabel={t('card.unpin')}
      onToggle={() => favorites.toggle(threadId)}
    />
  );
}

/** Moves a history row's chat to a workspace, or out of one. */
export function HistoryWorkspaceButton({
  workspaces,
  chat,
}: Readonly<{
  workspaces: ChatsRowActions['workspaces'];
  chat: GetThreadsResponseDtoItem;
}>) {
  const { t } = useTranslation('common');
  const transition = useDropdownDialogTransition();
  const label = t('sidebar.addToWorkspace');
  return (
    <DropdownMenu>
      <Tooltip>
        <TooltipTrigger asChild>
          <DropdownMenuTrigger asChild>
            <Button
              variant="ghost"
              size="icon"
              aria-label={label}
              data-testid="chat-workspace-menu-trigger"
            >
              <FolderOpen />
            </Button>
          </DropdownMenuTrigger>
        </TooltipTrigger>
        <TooltipContent>{label}</TooltipContent>
      </Tooltip>
      <DropdownMenuContent
        align="end"
        onCloseAutoFocus={transition.handleCloseAutoFocus}
      >
        <WorkspacePickerMenuWithCreate
          workspaces={workspaces.items}
          selectedWorkspaceId={chat.workspaceId}
          onClear={() => workspaces.moveThread(chat.id, null)}
          onSelect={(workspace) => workspaces.moveThread(chat.id, workspace.id)}
          onCreateNew={() =>
            transition.requestDialogOpen(() => workspaces.create(chat.id))
          }
        />
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
