import { useEffect, useLayoutEffect, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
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
import {
  chatHistoryPageCount,
  chatHistoryPageInRange,
  chatHistoryQuery,
} from '#/shared/api/history-query.ts';
import {
  createChatRunLifecycle,
  type ChatRunLifecycle,
} from '#/shared/lib/run-lifecycle.ts';
import { useDeleteHistoryChat } from '#/features/thread-actions/index.ts';
import {
  ChatClientProvider,
  useChatClient,
} from '#/shared/api/chat-client-context.tsx';

/** A page the host keeps, e.g. in its URL. */
export interface HistoryPagination {
  /** 1-based. */
  readonly page: number;
  readonly onPage: (page: number) => void;
}

export interface HistoryProps {
  readonly config: ChatViewConfig;
  readonly onSelect: (threadId: string) => void;
  /** Stops a deleted chat's run; the session's lifecycle, like `Conversation`'s. */
  readonly lifecycle?: ChatRunLifecycle;
  /** Lists only the chats whose title or content matches. */
  readonly search?: string;
  /** Lists only the chats filed under any of these workspaces. */
  readonly workspaceIds?: readonly string[];
  /** Without it, the history keeps its page itself. */
  readonly pagination?: HistoryPagination;
  /**
   * Whether the user has no chats at all, so the host can frame that as a
   * full-screen message instead of a list.
   */
  readonly onEmptyChange?: (empty: boolean) => void;
}

/**
 * The user's chats of the session's surface, a page at a time, each opening
 * through `onSelect`. The package loads them and handles deletion; pinning
 * and moving show when `favorites` and `workspaces` are passed.
 */
export function History(props: HistoryProps) {
  return (
    <ChatClientProvider client={props.config.client}>
      <HistorySession key={props.config.sessionKey} {...props} />
    </ChatClientProvider>
  );
}

function HistorySession(props: HistoryProps) {
  const [ownedLifecycle] = useState(() =>
    createChatRunLifecycle(props.config.client.runs),
  );
  return (
    <HistoryPages
      key={JSON.stringify([props.search ?? '', props.workspaceIds ?? []])}
      {...props}
      lifecycle={props.lifecycle ?? ownedLifecycle}
    />
  );
}

function useHistoryPage(pagination: HistoryPagination | undefined) {
  const [ownPage, setOwnPage] = useState(1);
  return pagination
    ? ([pagination.page, pagination.onPage] as const)
    : ([ownPage, setOwnPage] as const);
}

type PagesProps = HistoryProps & { readonly lifecycle: ChatRunLifecycle };

function HistoryPages(props: PagesProps) {
  const { search, workspaceIds, onEmptyChange } = props;
  const [page, setPage] = useHistoryPage(props.pagination);
  const client = useChatClient();
  const query = useQuery(
    chatHistoryQuery(client, { search, workspaceIds, page }),
  );
  const total = query.data?.pagination.total;
  const pageInRange = chatHistoryPageInRange(page, total);
  const empty =
    query.data?.data.length === 0 && page === 1 && !isFiltered(props);
  useEffect(() => {
    if (pageInRange !== page) setPage(pageInRange);
  }, [page, pageInRange, setPage]);
  useLayoutEffect(() => {
    onEmptyChange?.(empty);
  }, [empty, onEmptyChange]);

  if (query.isError && !query.data) {
    return <HistoryLoadError onRetry={() => void query.refetch()} />;
  }
  if (!query.data || pageInRange !== page) return <HistoryLoading />;
  return (
    <HistoryList
      {...props}
      chats={query.data.data}
      page={page}
      pageCount={chatHistoryPageCount(page, total, query.data.data.length)}
      onPage={setPage}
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

type ListProps = PagesProps & {
  readonly chats: readonly GetThreadsResponseDtoItem[];
  readonly page: number;
  readonly pageCount: number;
  readonly onPage: (page: number) => void;
};

function HistoryList(props: ListProps) {
  const { t } = useTranslation('common');
  const { config, lifecycle, chats } = props;
  const deletion = useDeleteHistoryChat(config, lifecycle);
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
          searching={isFiltered(props)}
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

function isFiltered({
  search,
  workspaceIds,
}: Pick<HistoryProps, 'search' | 'workspaceIds'>): boolean {
  return Boolean(search) || Boolean(workspaceIds?.length);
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
