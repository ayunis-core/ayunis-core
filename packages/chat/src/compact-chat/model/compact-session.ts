import { QueryClient } from '@tanstack/react-query';
import type { ChatClient } from '#/shared/api/chat-client.ts';
import { createChatRunLifecycle } from '#/shared/lib/run-lifecycle.ts';
import { createMemoryChatDraftStorage } from '#/shared/lib/use-chat-draft.ts';

export interface CompactChatSession {
  /** Includes the session generation so same-user reauthentication starts fresh. */
  readonly key: string;
  readonly client: ChatClient;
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

export function createCompactSession(client: ChatClient) {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false, refetchOnWindowFocus: false } },
  });
  const lifecycle = createChatRunLifecycle(client.runs);
  const drafts = createMemoryChatDraftStorage();
  return {
    queryClient,
    client,
    lifecycle,
    drafts,
    reset() {
      lifecycle.reset();
      drafts.clear();
      queryClient.clear();
    },
    async threadExists(this: void, threadId: string) {
      try {
        await queryClient.query({
          queryKey: client.keys.thread(threadId),
          queryFn: ({ signal }) => client.threads.get(threadId, signal),
          staleTime: 0,
        });
        return true;
      } catch (error) {
        return !isMissing(error);
      }
    },
    refreshThread(this: void, threadId: string) {
      for (const queryKey of [
        client.keys.thread(threadId),
        client.keys.threads(),
        client.keys.activeRuns(),
      ]) {
        void queryClient.invalidateQueries({ queryKey });
      }
    },
  };
}
