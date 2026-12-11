import type { QueryClient } from '@tanstack/react-query';
import { getThreadsControllerFindOneQueryKey } from '@/shared/api/endpoints';
import type { GetThreadResponseDto } from '@/shared/api/schemas';

/**
 * Drops messages from the cached chat. A fetch that was already under way is
 * cancelled first, so it cannot bring them back.
 */
export function dropCachedMessages(
  queryClient: QueryClient,
  threadId: string,
  messageIds: ReadonlySet<string>,
): void {
  const queryKey = getThreadsControllerFindOneQueryKey(threadId);
  void queryClient.cancelQueries({ queryKey, exact: true });
  queryClient.setQueryData<GetThreadResponseDto>(queryKey, (thread) =>
    thread
      ? {
          ...thread,
          messages: thread.messages.filter(({ id }) => !messageIds.has(id)),
        }
      : thread,
  );
}
