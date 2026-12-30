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
import type {
  ChatFavorites,
  ChatWorkspaces,
} from '#/shared/config/chat-config.ts';
import { PinButton } from '#/shared/ui/conversation-header-controls.tsx';
import {
  WorkspacePickerMenuWithCreate,
  useMenuDialogTransition,
} from '#/features/workspaces/index.ts';

/** Pins or unpins a history row's chat. */
export function HistoryPinButton({
  favorites,
  threadId,
}: Readonly<{ favorites: ChatFavorites; threadId: string }>) {
  const { t } = useTranslation('chats');
  const isPinned = favorites.isFavorite(threadId);
  return (
    <PinButton
      isPinned={isPinned}
      label={isPinned ? t('card.unpin') : t('card.pin')}
      onToggle={() => favorites.toggle(threadId)}
    />
  );
}

/** Moves a history row's chat to a workspace, or out of one. */
export function HistoryWorkspaceButton({
  workspaces,
  chat,
}: Readonly<{ workspaces: ChatWorkspaces; chat: GetThreadsResponseDtoItem }>) {
  const { t } = useTranslation('common');
  const transition = useMenuDialogTransition();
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
