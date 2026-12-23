import { useLayoutEffect } from 'react';
import { useTranslation } from 'react-i18next';
import { MessageCircle } from 'lucide-react';
import type { GetThreadsResponseDtoItem } from '@ayunis/api-client/schemas';
import { PaginationControls } from '@ayunis/ui/blocks/pagination';
import { Button } from '@ayunis/ui/components/button';
import type {
  ChatFavorites,
  ChatViewConfig,
} from '#/shared/config/chat-config.ts';
import {
  HistoryRow,
  ChatHistory,
  ChatHistoryEmptyState,
  ChatHistoryError,
  ChatHistoryLoading,
} from '#/widgets/history-list/index.ts';
import { useHistory, type HistoryOptions } from '#/engine/index.ts';
import { useDeleteHistoryChat } from '#/features/thread-actions/index.ts';

export type { HistoryPagination } from '#/engine/index.ts';

export interface HistoryProps extends HistoryOptions {
  readonly config: ChatViewConfig;
  readonly onSelect: (threadId: string) => void;
  /**
   * Whether the user has no chats at all, so the host can frame that as a
   * full-screen message instead of a list.
   */
  readonly onEmptyChange?: (empty: boolean) => void;
}

/**
 * The user's chats of the session's surface, a page at a time, each opening
 * through `onSelect`. The package loads them and handles deletion, stopping
 * a deleted chat's run in the session; pinning and moving show when
 * `favorites` and `workspaces` are passed.
 */
export function History(props: HistoryProps) {
  return (
    <HistoryPages
      key={JSON.stringify([
        props.config.sessionKey,
        props.search ?? '',
        props.workspaceIds ?? [],
      ])}
      {...props}
    />
  );
}

function HistoryPages(props: HistoryProps) {
  const { onEmptyChange } = props;
  const history = useHistory(props);
  useLayoutEffect(() => {
    onEmptyChange?.(history.empty);
  }, [history.empty, onEmptyChange]);

  if (history.failed) {
    return <HistoryLoadError onRetry={history.retry} />;
  }
  if (!history.chats) return <HistoryLoading />;
  return (
    <HistoryList
      {...props}
      chats={history.chats}
      filtered={history.filtered}
      page={history.page}
      pageCount={history.pageCount}
      onPage={history.setPage}
    />
  );
}

function HistoryLoading() {
  const { t } = useTranslation('chats');
  return <ChatHistoryLoading label={t('page.title')} />;
}

function HistoryLoadError({ onRetry }: Readonly<{ onRetry: () => void }>) {
  const { t } = useTranslation('chats');
  return (
    <ChatHistoryError
      message={t('history.loadFailed')}
      retryLabel={t('history.retry')}
      onRetry={onRetry}
    />
  );
}

type ListProps = HistoryProps & {
  readonly chats: readonly GetThreadsResponseDtoItem[];
  readonly filtered: boolean;
  readonly page: number;
  readonly pageCount: number;
  readonly onPage: (page: number) => void;
};

function HistoryList(props: ListProps) {
  const { t } = useTranslation('common');
  const { config, chats } = props;
  const deletion = useDeleteHistoryChat(config);
  return (
    <ChatHistory
      chats={favoritesFirst(chats, config.favorites)}
      renderChat={(chat) => (
        <HistoryRow
          chat={chat}
          config={config}
          deleting={deletion.deletingId === chat.id}
          onSelect={props.onSelect}
          onDelete={deletion.deleteThread}
        />
      )}
      empty={
        <HistoryEmpty
          searching={props.filtered}
          onNewChat={config.events.onNewChat}
        />
      }
      pagination={
        <PaginationControls
          compact={config.layout === 'narrow'}
          className="mt-6"
          testId="chat-history"
          labels={{
            navigation: t('common.pagination.navigation'),
            previous: t('common.pagination.previous'),
            next: t('common.pagination.next'),
          }}
          currentPage={props.page}
          totalPages={props.pageCount}
          onPageChange={props.onPage}
        />
      }
    />
  );
}

function favoritesFirst(
  chats: readonly GetThreadsResponseDtoItem[],
  favorites: ChatFavorites | undefined,
): readonly GetThreadsResponseDtoItem[] {
  if (!favorites) return chats;
  return [
    ...chats.filter(({ id }) => favorites.isFavorite(id)),
    ...chats.filter(({ id }) => !favorites.isFavorite(id)),
  ];
}

function HistoryEmpty({
  searching,
  onNewChat,
}: Readonly<{ searching: boolean; onNewChat: () => void }>) {
  const { t } = useTranslation('chats');
  if (searching) {
    return (
      <ChatHistoryEmptyState
        title={t('emptyState.noResultsTitle')}
        description={t('emptyState.noResultsDescription')}
      />
    );
  }
  return (
    <ChatHistoryEmptyState
      title={t('emptyState.title')}
      description={t('emptyState.description')}
      action={
        <Button type="button" onClick={onNewChat}>
          <MessageCircle />
          {t('emptyState.startChat')}
        </Button>
      }
    />
  );
}
