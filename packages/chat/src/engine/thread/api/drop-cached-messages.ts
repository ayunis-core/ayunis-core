import type { QueryClient, QueryKey } from '@tanstack/react-query';
import type { GetThreadResponseDto } from '@ayunis/api-client/schemas';

/**
 * Drops messages from the cached chat. A fetch that was already under way is
 * cancelled first, so it cannot bring them back.
 */
export function dropCachedMessages(
  queryClient: QueryClient,
  queryKey: QueryKey,
  messageIds: ReadonlySet<string>,
): void {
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
