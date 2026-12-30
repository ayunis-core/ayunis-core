import { useMemo, useSyncExternalStore } from 'react';
import { useChatRuntime } from '#/engine/runtime/chat-runtime-provider.tsx';

/** Sends a message as if the user had typed it, while the chat can send one. */
export function useMessageRequest(threadId: string) {
  const { runs } = useChatRuntime();
  const accepts = () => runs.acceptsMessageRequests(threadId);
  const canSend = useSyncExternalStore(
    runs.subscribeToMessageRequests,
    accepts,
    accepts,
  );
  return useMemo(
    () => ({
      canSend,
      send: (text: string) => {
        runs.requestMessage(threadId, text);
      },
    }),
    [canSend, runs, threadId],
  );
}
