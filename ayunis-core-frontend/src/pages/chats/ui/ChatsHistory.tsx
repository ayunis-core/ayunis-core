import { useNavigate, useRouter } from '@tanstack/react-router';
import { History, useHistoryItem } from '@ayunis/chat/ui';
import { sortFavoritesFirst, useFavorites } from '@/features/favorites';
import {
  useChatsRowActions,
  type ChatsRowActions,
} from '@/pages/chats/hooks/useChatsRowActions';
import { chatsHistoryFilters } from '@/pages/chats/lib/chats-history-filters';
import {
  HistoryPinButton,
  HistoryWorkspaceButton,
} from './ChatsHistoryRowActions';

interface ChatsHistoryProps {
  readonly sessionKey: string;
  readonly search?: string;
  readonly workspaceIds: readonly string[];
  readonly page: number;
  readonly onPage: (page: number) => void;
  readonly onEmptyChange: (empty: boolean) => void;
  readonly onCreateWorkspace: (threadId: string) => void;
}

/** The user's Web chats, pinned ones first, a page at a time. */
export default function ChatsHistory({
  sessionKey,
  search,
  workspaceIds,
  page,
  onPage,
  onEmptyChange,
  onCreateWorkspace,
}: Readonly<ChatsHistoryProps>) {
  const navigate = useNavigate();
  const router = useRouter();
  const { favorites } = useFavorites();
  const actions = useChatsRowActions(onCreateWorkspace);
  return (
    <History.Root
      key={sessionKey}
      search={search}
      filters={chatsHistoryFilters(workspaceIds)}
      filtered={workspaceIds.length > 0}
      pagination={{ page, onPage }}
      onSelect={(threadId) =>
        void navigate({ to: '/chats/$threadId', params: { threadId } })
      }
      hrefFor={(threadId) =>
        router.buildLocation({ to: '/chats/$threadId', params: { threadId } })
          .href
      }
      onEmptyChange={onEmptyChange}
      onThreadDeleted={() => void router.invalidate()}
    >
      <History.LoadError />
      <History.Loading />
      <History.Empty onNewChat={() => void navigate({ to: '/chat' })} />
      <History.List
        order={(chats) => sortFavoritesFirst([...chats], favorites, 'thread')}
      >
        <ChatsHistoryRow actions={actions} />
      </History.List>
      <History.Pagination />
    </History.Root>
  );
}

function ChatsHistoryRow({ actions }: Readonly<{ actions: ChatsRowActions }>) {
  const { chat } = useHistoryItem();
  return (
    <History.Item>
      <HistoryPinButton favorites={actions.favorites} threadId={chat.id} />
      <HistoryWorkspaceButton workspaces={actions.workspaces} chat={chat} />
    </History.Item>
  );
}
