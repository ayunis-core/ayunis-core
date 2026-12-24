import type { ComponentProps } from 'react';
import type {
  HistoryPinButton,
  HistoryWorkspaceButton,
} from '@ayunis/chat/pieces';
import {
  isFavorite,
  useFavorites,
  useToggleFavorite,
} from '@/features/favorites';
import { useWorkspaces } from '@/features/workspaces';
import { useAssignThreadToWorkspace } from '@/widgets/chat-workspace-menu';

/** What a history row's pin and Move to workspace act on. */
export interface ChatsRowActions {
  readonly favorites: ComponentProps<typeof HistoryPinButton>['favorites'];
  readonly workspaces: ComponentProps<
    typeof HistoryWorkspaceButton
  >['workspaces'];
}

export function useChatsRowActions(
  /** Opens the workspace creation, which files the chat there. */
  onCreateWorkspace: (threadId: string) => void,
): ChatsRowActions {
  const { workspaces } = useWorkspaces();
  const { mutate: assignToWorkspace } = useAssignThreadToWorkspace();
  const { favorites } = useFavorites();
  const { toggle } = useToggleFavorite();
  return {
    favorites: {
      isFavorite: (threadId) => isFavorite(favorites, threadId, 'thread'),
      toggle: (threadId) => toggle('thread', threadId),
    },
    workspaces: {
      items: workspaces,
      // The history starts no chat, so it has no workspace to select.
      selected: null,
      select: () => undefined,
      moveThread: (threadId, workspaceId) =>
        assignToWorkspace({ threadId, workspaceId }),
      create: (threadId) => {
        if (threadId) onCreateWorkspace(threadId);
      },
    },
  };
}
