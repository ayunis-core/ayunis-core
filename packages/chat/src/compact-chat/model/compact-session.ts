import { QueryClient } from '@tanstack/react-query';
import {
  activeRunsControllerCancel,
  getActiveRunsControllerFindActiveQueryKey,
  getThreadsControllerFindAllQueryKey,
  getThreadsControllerFindOneQueryKey,
  getThreadsControllerFindOneQueryOptions,
} from '@ayunis/api-client/endpoints';
import type { GetThreadResponseDto } from '@ayunis/api-client/schemas';
import type { ApiTransport } from '@ayunis/api-client/transport';
import { createChatRunLifecycle } from '#/shared/lib/run-lifecycle.ts';
import { createAuthenticatedRunEndpoints } from '#/shared/lib/run-endpoints.ts';
import { createMemoryChatDraftStorage } from '#/shared/lib/use-chat-draft.ts';

export interface CompactChatSession {
  /** Includes the session generation so same-user reauthentication starts fresh. */
  readonly key: string;
  readonly fetch: ApiTransport['fetch'];
  readonly onEnd: (listener: () => void) => () => void;
  readonly signOut: () => Promise<void>;
}

function isMissing(error: unknown): boolean {
  if (!error || typeof error !== 'object' || !('response' in error))
    return false;
  const response = error.response;
  return Boolean(
    response &&
    typeof response === 'object' &&
    'status' in response &&
    response.status === 404,
  );
}

export function createCompactSession(fetch: CompactChatSession['fetch']) {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false, refetchOnWindowFocus: false } },
  });
  const transport = createAuthenticatedRunEndpoints(
    fetch,
    activeRunsControllerCancel,
  );
  const lifecycle = createChatRunLifecycle(transport);
  const drafts = createMemoryChatDraftStorage();
  return {
    queryClient,
    transport,
    lifecycle,
    drafts,
    reset() {
      lifecycle.reset();
      drafts.clear();
      queryClient.clear();
    },
    loadedThread(this: void, threadId: string) {
      return queryClient.getQueryData<GetThreadResponseDto>(
        getThreadsControllerFindOneQueryKey(threadId),
      );
    },
    async threadExists(this: void, threadId: string) {
      try {
        await queryClient.query({
          ...getThreadsControllerFindOneQueryOptions(threadId),
          staleTime: 0,
        });
        return true;
      } catch (error) {
        return !isMissing(error);
      }
    },
    refreshThread(this: void, threadId: string) {
      for (const queryKey of [
        getThreadsControllerFindOneQueryKey(threadId),
        getThreadsControllerFindAllQueryKey(),
        getActiveRunsControllerFindActiveQueryKey(),
      ]) {
        void queryClient.invalidateQueries({ queryKey });
      }
    },
  };
}
