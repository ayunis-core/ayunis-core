import { useCallback } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useChatRuntime } from '#/engine/runtime/chat-runtime-provider.tsx';

/**
 * Saves the new text of a sent prompt. Resolves whether it was saved, once
 * the chat shows the stored text (anonymized in an anonymous chat).
 */
export function useEditMessage(threadId: string) {
  const queryClient = useQueryClient();
  const { client, notices } = useChatRuntime();
  const { mutateAsync } = useMutation({
    mutationFn: ({ messageId, text }: { messageId: string; text: string }) =>
      client.messages.edit(threadId, messageId, text),
    onSuccess: () =>
      queryClient.refetchQueries({ queryKey: client.keys.thread(threadId) }),
    onError: () =>
      notices.raise({
        level: 'error',
        ns: 'chat',
        key: 'chat.editMessage.error',
      }),
  });
  return useCallback(
    async (messageId: string, text: string) => {
      try {
        await mutateAsync({ messageId, text });
        return true;
      } catch {
        return false;
      }
    },
    [mutateAsync, threadId],
  );
}
