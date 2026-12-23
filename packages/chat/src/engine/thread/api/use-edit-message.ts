import { useCallback } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { showError } from '#/engine/lib/chat-toasts.ts';
import { useChatClient } from '#/engine/runtime/chat-runtime-provider.tsx';

/**
 * Saves the new text of a sent prompt. Resolves whether it was saved, once
 * the chat shows the stored text (anonymized in an anonymous chat).
 */
export function useEditMessage(threadId: string) {
  const { t } = useTranslation('chat');
  const queryClient = useQueryClient();
  const client = useChatClient();
  const { mutateAsync } = useMutation({
    mutationFn: ({ messageId, text }: { messageId: string; text: string }) =>
      client.messages.edit(threadId, messageId, text),
    onSuccess: () =>
      queryClient.refetchQueries({ queryKey: client.keys.thread(threadId) }),
    onError: () => showError(t('chat.editMessage.error')),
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
