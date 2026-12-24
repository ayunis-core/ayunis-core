import { queryOptions } from '@tanstack/react-query';
import type { ThreadsControllerFindAllParams } from '@ayunis/api-client/schemas';
import type { ChatClient } from '#/engine/client/chat-client.ts';

const CHAT_HISTORY_PAGE_SIZE = 20;

/**
 * Further parameters of the chat list the history passes on. It pages
 * itself and takes the search and workspaces as its own options.
 */
export type ChatHistoryFilters = Omit<
  ThreadsControllerFindAllParams,
  'limit' | 'offset' | 'search' | 'workspaceIds'
>;

export interface ChatHistoryPageRequest {
  /** Matches a chat's title or content. */
  readonly search?: string;
  /** Matches chats filed under any of these workspaces; empty for all. */
  readonly workspaceIds?: readonly string[];
  /** 1-based. */
  readonly page: number;
  readonly filters?: ChatHistoryFilters;
}

/**
 * The query `History` loads a page with. The session decides whose and which
 * surface's chats come back, so the request names no surface. A host can
 * prefetch a page with it, e.g. in a route loader.
 */
export function chatHistoryQuery(
  client: ChatClient,
  { search, workspaceIds, page, filters }: ChatHistoryPageRequest,
) {
  const params = {
    ...filters,
    ...(search ? { search } : {}),
    ...(workspaceIds?.length ? { workspaceIds: [...workspaceIds] } : {}),
    limit: CHAT_HISTORY_PAGE_SIZE,
    offset: (page - 1) * CHAT_HISTORY_PAGE_SIZE,
  };
  return queryOptions({
    queryKey: client.keys.threads(params),
    queryFn: ({ signal }) => client.threads.list(params, signal),
  });
}

/** Without a total, a full page suggests there is a next one. */
export function chatHistoryPageCount(
  page: number,
  total: number | undefined,
  shown: number,
): number {
  if (total !== undefined) return Math.ceil(total / CHAT_HISTORY_PAGE_SIZE);
  return page + Number(shown === CHAT_HISTORY_PAGE_SIZE);
}

/** The last page that still has chats, once deleting emptied a later one. */
export function chatHistoryPageInRange(
  page: number,
  total: number | undefined,
): number {
  if (total === undefined || page === 1) return page;
  if ((page - 1) * CHAT_HISTORY_PAGE_SIZE < total) return page;
  return Math.max(1, Math.ceil(total / CHAT_HISTORY_PAGE_SIZE));
}
