import type { MouseEvent, ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { MessageCircle } from 'lucide-react';
import type { GetThreadsResponseDtoItem } from '@ayunis/api-client/schemas';
import { PaginationControls } from '@ayunis/ui/blocks/pagination';
import { Button } from '@ayunis/ui/components/button';
import { cn } from '@ayunis/ui/lib/cn';
import { ChatHistoryDeleteAction } from '#/features/thread-actions/index.ts';
import {
  ChatHistoryEmptyState,
  ChatHistoryEntry,
  ChatHistoryError,
  ChatHistoryLoading,
} from '#/widgets/history-list/index.ts';
import {
  HistoryItemContext,
  useHistoryItem,
  useHistoryScope,
} from '#/parts/history/model/history-scope.ts';

interface PartProps {
  readonly className?: string;
}

/** Shows while the page loads. */
export function Loading() {
  const { t } = useTranslation('chats');
  const { history } = useHistoryScope();
  if (history.failed || history.chats) return null;
  return <ChatHistoryLoading label={t('page.title')} />;
}

/** Shows when the page could not be loaded, with a retry. */
export function LoadError() {
  const { t } = useTranslation('chats');
  const { history } = useHistoryScope();
  if (!history.failed) return null;
  return (
    <ChatHistoryError
      message={t('history.loadFailed')}
      retryLabel={t('history.retry')}
      onRetry={history.retry}
    />
  );
}

/**
 * Shows when the page has no chats: that a search or filter matches none,
 * or that the user has none yet, with `onNewChat` as the way to start one.
 */
export function Empty({ onNewChat }: Readonly<{ onNewChat?: () => void }>) {
  const { t } = useTranslation('chats');
  const { history } = useHistoryScope();
  if (history.chats?.length !== 0) return null;
  if (history.filtered) {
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
        onNewChat && (
          <Button type="button" onClick={onNewChat}>
            <MessageCircle />
            {t('emptyState.startChat')}
          </Button>
        )
      }
    />
  );
}

type Chats = readonly GetThreadsResponseDtoItem[];

export interface ListProps extends PartProps {
  /** Arranges the page's chats, e.g. pinned ones first. */
  readonly order?: (chats: Chats) => Chats;
  /** How each chat is composed, in its scope; `<History.Item />` by default. */
  readonly children?: ReactNode;
}

/** The page's chats, each in its own scope for the item parts. */
export function List({ className, order, children }: ListProps) {
  const { history, deletingId } = useHistoryScope();
  if (!history.chats?.length) return null;
  const chats = order ? order(history.chats) : history.chats;
  return (
    <div className={cn('space-y-3', className)}>
      {chats.map((chat) => (
        <HistoryItemContext.Provider
          key={chat.id}
          value={{ chat, deleting: deletingId === chat.id }}
        >
          {children ?? <Item />}
        </HistoryItemContext.Provider>
      ))}
    </div>
  );
}

/** A plain click opens the chat in place; a modified one is left to the browser. */
function opensInPlace(event: MouseEvent, href: string | undefined): boolean {
  if (!href) return true;
  return (
    event.button === 0 &&
    !event.metaKey &&
    !event.ctrlKey &&
    !event.shiftKey &&
    !event.altKey
  );
}

/**
 * A chat's row: its title links to the chat, then its date and Delete with
 * a confirmation. `children` are further actions before Delete.
 */
export function Item({ children }: Readonly<{ children?: ReactNode }>) {
  const { t } = useTranslation('chats');
  const { onSelect, hrefFor, deleteThread } = useHistoryScope();
  const { chat, deleting } = useHistoryItem();
  const href = hrefFor?.(chat.id);
  return (
    <ChatHistoryEntry
      chat={chat}
      testId="chat-card"
      untitledLabel={t('card.untitled')}
      anonymousLabel={t('card.anonymous')}
      renderTitle={(title, className) => (
        <a
          href={href ?? `#chat-${chat.id}`}
          className={className}
          onClick={(event) => {
            if (!opensInPlace(event, href)) return;
            event.preventDefault();
            onSelect(chat.id);
          }}
        >
          {title}
        </a>
      )}
      actions={
        <>
          {children}
          <ChatHistoryDeleteAction
            title={chat.title || t('card.untitled')}
            busy={deleting}
            onDelete={() => deleteThread(chat.id)}
          />
        </>
      }
    />
  );
}

/** Moves between the pages once they have loaded. */
export function Pagination({
  className,
  compact,
}: PartProps & { readonly compact?: boolean }) {
  const { t } = useTranslation('common');
  const { history } = useHistoryScope();
  if (!history.chats) return null;
  return (
    <PaginationControls
      compact={compact}
      className={cn('mt-6', className)}
      testId="chat-history"
      labels={{
        navigation: t('common.pagination.navigation'),
        previous: t('common.pagination.previous'),
        next: t('common.pagination.next'),
      }}
      currentPage={history.page}
      totalPages={history.pageCount}
      onPageChange={history.setPage}
    />
  );
}
