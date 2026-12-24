import { useEffect, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import type { GetThreadsResponseDto } from '@ayunis/api-client/schemas';
import { useChatClient } from '#/engine/runtime/chat-runtime-provider.tsx';
import {
  chatHistoryPageCount,
  chatHistoryPageInRange,
  chatHistoryQuery,
  type ChatHistoryFilters,
} from './history-query';

/** A page the host keeps, e.g. in its URL. */
export interface HistoryPagination {
  /** 1-based. */
  readonly page: number;
  readonly onPage: (page: number) => void;
}

export interface HistoryOptions {
  /** Lists only the chats whose title or content matches. */
  readonly search?: string;
  /** Without it, the history keeps its page itself. */
  readonly pagination?: HistoryPagination;
  /**
   * Further parameters of the chat list. By default they scope the history,
   * e.g. to one routine's chats, so a scope without chats is `empty`.
   */
  readonly filters?: ChatHistoryFilters;
  /**
   * The `filters` are the user's choice, like a search: the history is
   * `filtered`, so a page without matches isn't `empty`.
   */
  readonly filtered?: boolean;
}

function useHistoryPage(pagination: HistoryPagination | undefined) {
  const [ownPage, setOwnPage] = useState(1);
  return pagination
    ? ([pagination.page, pagination.onPage] as const)
    : ([ownPage, setOwnPage] as const);
}

/**
 * The session's chats, a page at a time. A page emptied by deletions moves
 * back to the last page that still has chats.
 */
export function useHistory({
  search,
  pagination,
  filters,
  filtered: filteredByHost = false,
}: HistoryOptions) {
  const [page, setPage] = useHistoryPage(pagination);
  const client = useChatClient();
  const query = useQuery(chatHistoryQuery(client, { search, page, filters }));
  const pageInRange = chatHistoryPageInRange(
    page,
    query.data?.pagination.total,
  );
  const filtered = Boolean(search) || filteredByHost;
  useEffect(() => {
    if (pageInRange !== page) setPage(pageInRange);
  }, [page, pageInRange, setPage]);
  return {
    ...shownPage(query.data, page, pageInRange),
    page,
    setPage,
    filtered,
    /** The user has no chats at all. */
    empty: query.data?.data.length === 0 && page === 1 && !filtered,
    failed: query.isError && !query.data,
    retry: () => void query.refetch(),
  };
}

/** The page's chats, none while the page moves back into range. */
function shownPage(
  data: GetThreadsResponseDto | undefined,
  page: number,
  pageInRange: number,
) {
  if (!data || pageInRange !== page)
    return { chats: undefined, pageCount: page };
  return {
    chats: data.data,
    pageCount: chatHistoryPageCount(
      page,
      data.pagination.total,
      data.data.length,
    ),
  };
}
