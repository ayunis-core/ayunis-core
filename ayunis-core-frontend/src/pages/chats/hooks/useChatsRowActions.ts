import {
  isFavorite,
  useFavorites,
  useToggleFavorite,
} from '@/features/favorites';
import { useWorkspaces, type Workspace } from '@/features/workspaces';
import { useAssignThreadToWorkspace } from '@/widgets/chat-workspace-menu';

/** What a history row's pin and Move to workspace act on. */
export interface ChatsRowActions {
  readonly favorites: {
    readonly isFavorite: (threadId: string) => boolean;
    readonly toggle: (threadId: string) => void;
  };
  readonly workspaces: {
    readonly items: readonly Workspace[];
    /** `null` removes the chat from its workspace. */
    readonly moveThread: (threadId: string, workspaceId: string | null) => void;
    /** Opens the workspace creation, which files the chat there. */
    readonly create: (threadId: string) => void;
  };
}

export function useChatsRowActions(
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
      moveThread: (threadId, workspaceId) =>
        assignToWorkspace({ threadId, workspaceId }),
      create: onCreateWorkspace,
    },
  };
}
