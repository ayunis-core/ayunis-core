import type { ReactElement, ReactNode } from 'react';
import { render } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import {
  notServed,
  serveRequests,
  type ServedRequest,
} from '@/shared/api/serve-requests';
import { getThreadsControllerFindOneQueryKey } from '@/shared/api/endpoints';
import type { GetThreadResponseDto } from '@/shared/api/schemas';

/** What the chat composer loads for itself, answered with neutral defaults. */
const CHAT_DEFAULTS: Record<string, unknown> = {
  'GET /models/permitted/language-models': [],
  'GET /models/modes': [],
  'GET /feature-toggles': {},
  'GET /academy-access/status': { allowed: true },
  'GET /models/embedding/enabled': { isEmbeddingModelEnabled: false },
  'GET /models/default-selection': null,
  'GET /chat-settings/chat-start-defaults': { anonymousModeByDefault: false },
  'GET /runs/active': [],
};

/** A stored chat as the conversation loads it; tests give the parts they need. */
export type ServedThread = Pick<
  GetThreadResponseDto,
  'id' | 'title' | 'messages' | 'piiMasks'
> &
  Partial<GetThreadResponseDto>;

const servedThreads = new Map<string, GetThreadResponseDto>();

function storedThread(thread: ServedThread): GetThreadResponseDto {
  return { sources: [], ...thread } as GetThreadResponseDto;
}

/**
 * Stores chats as the API serves them, and puts them into the query cache
 * when given one, so a conversation renders them without waiting.
 */
export function serveThreads(
  threads: readonly ServedThread[],
  client?: QueryClient,
) {
  for (const thread of threads) {
    const stored = storedThread(thread);
    servedThreads.set(thread.id, stored);
    client?.setQueryData(
      getThreadsControllerFindOneQueryKey(thread.id),
      stored,
    );
  }
}

function servedThread(method: string, url: string) {
  const id = method === 'GET' ? /^\/threads\/([^/?]+)$/.exec(url)?.[1] : null;
  return id ? servedThreads.get(id) : undefined;
}

export type { ServedRequest };

/**
 * Answers requests on the configured API transport by `METHOD /path` with a
 * response body, or a function of the request returning one; a route that
 * isn't served fails with 404. Returns the requests made.
 */
export function serveChatApi(routes: Record<string, unknown> = {}) {
  const served = { ...CHAT_DEFAULTS, ...routes };
  const requests: ServedRequest[] = [];
  serveRequests((request) => {
    requests.push(request);
    const key = `${request.method} ${request.url}`;
    const thread =
      key in served ? undefined : servedThread(request.method, request.url);
    if (thread) return thread;
    if (!(key in served)) throw notServed(request);
    const route = served[key];
    return typeof route === 'function'
      ? (route as (request: ServedRequest) => unknown)(request)
      : route;
  });
  return requests;
}

/** Renders with a fresh query client, as the chat package reads shared data through it. */
export function renderWithQueryClient(
  ui: ReactElement,
  threads: readonly ServedThread[] = [],
) {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
  });
  serveThreads(threads, client);
  function Providers({ children }: Readonly<{ children: ReactNode }>) {
    return (
      <QueryClientProvider client={client}>{children}</QueryClientProvider>
    );
  }
  return { client, ...render(ui, { wrapper: Providers }) };
}
