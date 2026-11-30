import { useCallback } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import {
  getThreadsControllerFindOneQueryKey,
  useThreadMessagesControllerEditMessage,
} from '@ayunis/api-client/endpoints';
import { showError } from '#/shared/lib/chat-toasts.ts';

/**
 * Saves the new text of a sent prompt. Resolves whether it was saved, once
 * the chat shows the stored text (anonymized in an anonymous chat).
 */
export function useEditMessage(threadId: string) {
  const { t } = useTranslation('chat');
  const queryClient = useQueryClient();
  const { mutateAsync } = useThreadMessagesControllerEditMessage({
    mutation: {
      onSuccess: () =>
        queryClient.refetchQueries({
          queryKey: getThreadsControllerFindOneQueryKey(threadId),
        }),
      onError: () => showError(t('chat.editMessage.error')),
    },
  });
  return useCallback(
    async (messageId: string, text: string) => {
      try {
        await mutateAsync({
          threadId,
          messageId,
          data: { text },
        });
        return true;
      } catch {
        return false;
      }
    },
    [mutateAsync, threadId],
  );
}
