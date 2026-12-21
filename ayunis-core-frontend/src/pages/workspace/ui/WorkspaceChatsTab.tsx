import { Link } from '@tanstack/react-router';
import { useTranslation } from 'react-i18next';
import { MessageSquare, Trash2 } from 'lucide-react';
import { PaginationControls } from '@ayunis/ui/blocks/pagination';
import { Button } from '@ayunis/ui/components/button';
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
import { useConfirmation } from '@/widgets/confirmation-modal';
import { usePaginationLabels } from '@/shared/hooks/usePaginationLabels';
import { ChatListItem } from '@/shared/ui/chat-list-item';
import { PinButton } from '@/shared/ui/pin-button';
import type { GetThreadsResponseDtoItem } from '@ayunis/api-client/schemas';

interface WorkspaceChatsTabProps {
  chats: GetThreadsResponseDtoItem[];
  workspaceId: string;
  chatSearch?: string;
  chatPage: number;
  chatPagination: { total?: number; limit: number; offset: number };
  onDeleteChat: (threadId: string) => void;
}

export function WorkspaceChatsTab({
  chats,
  workspaceId,
  chatSearch,
  chatPage,
  chatPagination,
  onDeleteChat,
}: Readonly<WorkspaceChatsTabProps>) {
  const paginationLabels = usePaginationLabels();
  const { t } = useTranslation('workspace');
  const { t: tChats } = useTranslation('chats');
  const { confirm } = useConfirmation();
  const { favorites } = useFavorites();
  const sortedChats = sortFavoritesFirst(chats, favorites, 'thread');
  const totalPages = Math.ceil(
    (chatPagination.total ?? 0) / chatPagination.limit,
  );

  if (chats.length === 0 && !chatSearch && chatPage === 1) {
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

  function handleDelete(chat: GetThreadsResponseDtoItem) {
    const title = chat.title ?? t('chat.untitled');
    confirm({
      title: tChats('card.confirmDelete.title'),
      description: tChats('card.confirmDelete.description', { title }),
      confirmText: tChats('card.confirmDelete.confirmText'),
      cancelText: tChats('card.confirmDelete.cancelText'),
      variant: 'destructive',
      onConfirm: () => onDeleteChat(chat.id),
    });
  }

  return (
    <div className="flex flex-col gap-3">
      {chats.length === 0 ? (
        <p className="text-muted-foreground">{t('page.noChatResults')}</p>
      ) : null}
      {sortedChats.map((chat) => (
        <WorkspaceChatRow key={chat.id} chat={chat} onDelete={handleDelete} />
      ))}
      <PaginationControls
        className="mt-6"
        currentPage={chatPage}
        totalPages={totalPages}
        labels={paginationLabels}
        renderLink={(page, children) => (
          <Link
            to="/workspaces/$workspaceId"
            params={{ workspaceId }}
            search={{ search: chatSearch || undefined, page }}
          >
            {children}
          </Link>
        )}
      />
    </div>
  );
}

interface WorkspaceChatRowProps {
  chat: GetThreadsResponseDtoItem;
  onDelete: (chat: GetThreadsResponseDtoItem) => void;
}

function WorkspaceChatRow({ chat, onDelete }: Readonly<WorkspaceChatRowProps>) {
  const { t } = useTranslation('workspace');
  const { t: tChats } = useTranslation('chats');
  const { favorites } = useFavorites();
  const { toggle: toggleFavorite } = useToggleFavorite();
  const isPinned = isFavorite(favorites, chat.id, 'thread');

  return (
    <ChatListItem
      chat={chat}
      testId={`workspace-chat-${chat.id}`}
      untitledLabel={t('chat.untitled')}
      anonymousLabel={tChats('card.anonymous')}
      actions={
        <>
          <PinButton
            isPinned={isPinned}
            pinLabel={tChats('card.pin')}
            unpinLabel={tChats('card.unpin')}
            onToggle={() => toggleFavorite('thread', chat.id)}
          />
          <Button
            variant="destructive-ghost"
            size="icon"
            aria-label={tChats('card.confirmDelete.title')}
            onClick={() => onDelete(chat)}
          >
            <Trash2 />
          </Button>
        </>
      }
    />
  );
}
