import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import type { ChatConfig } from '#/shared/config/chat-config.ts';
import { apiErrorCode, useChatRuntime } from '#/engine/index.ts';
import { showError, showSuccess } from '#/shared/lib/chat-toasts.ts';

export function useRenameThread(onRenamed: () => void) {
  const { t } = useTranslation('common');
  const queryClient = useQueryClient();
  const { client, runs } = useChatRuntime();
  return useMutation({
    mutationFn: ({ threadId, title }: { threadId: string; title: string }) =>
      client.threads.rename(threadId, title, runs.getSessionSignal()),
    onSuccess: (_data, { threadId }) => {
      for (const queryKey of [
        ...client.keys.threadLists(),
        client.keys.thread(threadId),
      ]) {
        void queryClient.invalidateQueries({ queryKey });
      }
      showSuccess(t('sidebar.renameThreadSuccess'));
      onRenamed();
    },
    onError: () => showError(t('sidebar.renameThreadError')),
  });
}

interface DeletionNotices {
  readonly onDeleted?: () => void;
  readonly onFailed: (error: unknown) => void;
}

function useThreadDeletion(
  onThreadDeleted: ((threadId: string) => void) | undefined,
  notices: DeletionNotices,
) {
  const queryClient = useQueryClient();
  const { client, runs, drafts } = useChatRuntime();
  const mutation = useMutation({
    mutationFn: (threadId: string) =>
      client.threads.delete(threadId, runs.getSessionSignal()),
    onSuccess: (_data, threadId) => {
      drafts.write(threadId, '');
      notices.onDeleted?.();
      onThreadDeleted?.(threadId);
      // After the host left the chat, so an open conversation doesn't refetch it.
      queryClient.removeQueries({
        queryKey: client.keys.thread(threadId),
        exact: true,
      });
    },
    onError: notices.onFailed,
    onSettled: () => {
      for (const queryKey of client.keys.threadLists()) {
        void queryClient.invalidateQueries({ queryKey });
      }
    },
  });
  const deleteThread = (threadId: string) => {
    // The run is aborted before the request, so no answer lands in a deleted chat.
    runs.resetSubmission(threadId);
    runs.abortActiveThreadRun(threadId);
    runs.cancelDeferredThreadRun(threadId);
    mutation.mutate(threadId);
  };
  return {
    deleteThread,
    deletingId: mutation.isPending ? mutation.variables : undefined,
  };
}

/** Deletes the open chat from its header menu. */
export function useDeleteThread(config: Pick<ChatConfig, 'events'>) {
  const { t } = useTranslation('chat');
  return useThreadDeletion(config.events.onThreadDeleted, {
    onFailed: (error) => {
      console.error('Failed to delete thread', error);
      showError(t('chat.errorDeleteThread'));
    },
  }).deleteThread;
}

/** Deletes a chat from the history and says whether that worked. */
export function useDeleteHistoryChat(
  onThreadDeleted?: (threadId: string) => void,
) {
  const { t } = useTranslation('chats');
  return useThreadDeletion(onThreadDeleted, {
    onDeleted: () => showSuccess(t('delete.success')),
    onFailed: (error) =>
      showError(
        apiErrorCode(error) === 'THREAD_NOT_FOUND'
          ? t('delete.notFound')
          : t('delete.error'),
      ),
  });
}
