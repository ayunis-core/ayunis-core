import type { ReactElement, ReactNode } from 'react';
import { render } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { getApiTransport } from '@ayunis/api-client/transport';
import { getThreadsControllerFindOneQueryKey } from '@ayunis/api-client/endpoints';
import type { GetThreadResponseDto } from '@ayunis/api-client/schemas';
import {
  ChatRuntimeProvider,
  createChatRuntime,
  type ChatClient,
  type ChatRuntime,
} from '#/engine.ts';
import type { RunEndpoints } from '#/runs.ts';
import { Notices } from '#/ui.ts';
import { createUserChatClient } from '#/user-client.ts';

const userClient = createUserChatClient();

/**
 * The user client on the configured API transport. Given `runs`, they replace
 * its run endpoints; the runs in progress still come from the served API.
 */
export function servedChatClient(runs?: RunEndpoints): ChatClient {
  if (!runs) return userClient;
  return { ...userClient, runs: { active: userClient.runs.active, ...runs } };
}

/** What the chat composer loads for itself, answered with neutral defaults. */
const CHAT_DEFAULTS: Record<string, unknown> = {
  'GET /models/permitted/language-models': [],
  'GET /models/modes': [],
  'GET /auth/me': { scopes: [] },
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

export interface ServedRequest {
  readonly method: string;
  readonly url: string;
  readonly data: unknown;
}

/**
 * Answers requests on the configured API transport by `METHOD /path` with a
 * response body, or a function of the request returning one; a route that
 * isn't served fails with 404. Returns the requests made.
 */
export function serveChatApi(routes: Record<string, unknown> = {}) {
  const served = { ...CHAT_DEFAULTS, ...routes };
  const requests: ServedRequest[] = [];
  getApiTransport().axios.defaults.adapter = async (config) => {
    const method = (config.method ?? 'get').toUpperCase();
    const url = config.url ?? '';
    requests.push({ method, url, data: config.data });
    const key = `${method} ${url}`;
    const thread = key in served ? undefined : servedThread(method, url);
    if (thread) {
      return {
        data: thread,
        status: 200,
        statusText: 'OK',
        headers: {},
        config,
      };
    }
    if (!(key in served)) {
      throw Object.assign(new Error(`Not served: ${key}`), {
        isAxiosError: true,
        response: { status: 404, data: { code: 'NOT_FOUND' } },
      });
    }
    const route = served[key];
    const data: unknown =
      typeof route === 'function'
        ? await (route as (request: typeof config) => unknown)(config)
        : route;
    return { data, status: 200, statusText: 'OK', headers: {}, config };
  };
  return requests;
}

export interface AnsweredRequest {
  readonly method: string;
  readonly url: string;
  readonly params?: unknown;
  /** A JSON body parsed; anything else as sent. */
  readonly data: unknown;
}

function parsedBody(data: unknown): unknown {
  if (typeof data !== 'string') return data;
  try {
    return JSON.parse(data);
  } catch {
    return data;
  }
}

/**
 * Answers every request on the configured API transport with what `answer`
 * resolves to; a rejection fails the request with that error.
 */
export function answerChatApi(answer: (request: AnsweredRequest) => unknown) {
  getApiTransport().axios.defaults.adapter = async (config) => ({
    data: await answer({
      method: (config.method ?? 'get').toUpperCase(),
      url: config.url ?? '',
      params: config.params,
      data: parsedBody(config.data),
    }),
    status: 200,
    statusText: 'OK',
    headers: {},
    config,
  });
}

/**
 * Renders with a fresh query client, as the chat package reads shared data
 * through it, in a session on the served API unless given another one.
 */
export function renderWithQueryClient(
  ui: ReactElement,
  threads: readonly ServedThread[] = [],
  runtime: ChatRuntime = createChatRuntime(servedChatClient()),
) {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
  });
  serveThreads(threads, client);
  function Providers({ children }: Readonly<{ children: ReactNode }>) {
    return (
      <QueryClientProvider client={client}>
        <ChatRuntimeProvider runtime={runtime}>
          <Notices.Outlet />
          {children}
        </ChatRuntimeProvider>
      </QueryClientProvider>
    );
  }
  return { client, runtime, ...render(ui, { wrapper: Providers }) };
}
