import { QueryClient } from '@tanstack/react-query';
import type { ChatRuntime } from '#/engine/index.ts';

export interface CompactChatSession {
  /** Includes the session generation so same-user reauthentication starts fresh. */
  readonly key: string;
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

/** The pane's cache, on top of the session's chat runtime. */
export function createCompactSession(runtime: ChatRuntime) {
  const { client } = runtime;
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false, refetchOnWindowFocus: false } },
  });
  return {
    queryClient,
    runtime,
    reset() {
      runtime.reset();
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
