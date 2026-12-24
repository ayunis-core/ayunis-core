import { Link, useNavigate, useRouter } from '@tanstack/react-router';
import { useTranslation } from 'react-i18next';
import { MessageSquare } from 'lucide-react';
import {
  History,
  useHistoryItem,
  useHistoryState,
  type HistoryPaginationProps,
} from '@ayunis/chat/ui';
import {
  Empty,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from '@ayunis/ui/components/empty';
import {
  isFavorite,
  sortFavoritesFirst,
  useFavorites,
  useToggleFavorite,
} from '@/features/favorites';
import { PinButton } from '@/shared/ui/pin-button';

interface WorkspaceChatsTabProps {
  workspaceId: string;
  chatSearch?: string;
  chatPage: number;
}

export function WorkspaceChatsTab({
  workspaceId,
  chatSearch,
  chatPage,
}: Readonly<WorkspaceChatsTabProps>) {
  const navigate = useNavigate();
  const router = useRouter();
  const pageLocation = (page: number) =>
    ({
      to: '/workspaces/$workspaceId',
      params: { workspaceId },
      search: { search: chatSearch || undefined, page },
    }) as const;

  return (
    <History.Root
      filters={{ workspaceId }}
      search={chatSearch}
      pagination={{
        page: chatPage,
        onPage: (page) => void navigate(pageLocation(page)),
      }}
      onSelect={(threadId) =>
        void navigate({ to: '/chats/$threadId', params: { threadId } })
      }
      hrefFor={(threadId) =>
        router.buildLocation({ to: '/chats/$threadId', params: { threadId } })
          .href
      }
      // The tab's count comes from the route loader.
      onThreadDeleted={() => void router.invalidate()}
    >
      <WorkspaceChats
        pageLink={(page, children) => (
          <Link {...pageLocation(page)}>{children}</Link>
        )}
      />
    </History.Root>
  );
}

function WorkspaceChats({
  pageLink,
}: Readonly<{ pageLink: HistoryPaginationProps['renderLink'] }>) {
  const { t } = useTranslation('workspace');
  const { chats, empty } = useHistoryState();
  const { favorites } = useFavorites();

  if (empty) {
    return (
      <Empty data-testid="workspace-chats-empty">
        <EmptyMedia variant="icon">
          <MessageSquare />
        </EmptyMedia>
        <EmptyHeader>
          <EmptyTitle>{t('page.emptyChatsTitle')}</EmptyTitle>
          <EmptyDescription>{t('page.emptyChats')}</EmptyDescription>
        </EmptyHeader>
      </Empty>
    );
  }

  return (
    <div className="flex flex-col gap-3">
      {chats?.length === 0 ? (
        <p className="text-muted-foreground">{t('page.noChatResults')}</p>
      ) : null}
      <History.List
        order={(page) => sortFavoritesFirst([...page], favorites, 'thread')}
      >
        <WorkspaceChatRow />
      </History.List>
      <History.Pagination renderLink={pageLink} />
    </div>
  );
}

function WorkspaceChatRow() {
  const { t } = useTranslation('workspace');
  const { t: tChats } = useTranslation('chats');
  const { chat } = useHistoryItem();
  const { favorites } = useFavorites();
  const { toggle: toggleFavorite } = useToggleFavorite();
  const isPinned = isFavorite(favorites, chat.id, 'thread');

  return (
    <History.Item
      testId={`workspace-chat-${chat.id}`}
      untitledLabel={t('chat.untitled')}
    >
      <PinButton
        isPinned={isPinned}
        pinLabel={tChats('card.pin')}
        unpinLabel={tChats('card.unpin')}
        onToggle={() => toggleFavorite('thread', chat.id)}
      />
    </History.Item>
  );
}
