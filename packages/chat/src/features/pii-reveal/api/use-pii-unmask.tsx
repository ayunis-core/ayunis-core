import { useCallback } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import type { GetThreadResponseDto } from '@ayunis/api-client/schemas';
import type { PiiMaskEntry } from '#/shared/ui/markdown/index.ts';
import { showError, showSuccess } from '#/engine/lib/chat-toasts.ts';
import { useConfirmDialog } from '#/shared/ui/confirm-dialog.tsx';
import { mergePiiMasks } from '#/engine/runs/merge-pii-masks.ts';
import { apiErrorCode } from '#/engine/lib/api-error-code.ts';
import { useChatClient } from '#/engine/runtime/chat-runtime-provider.tsx';

function useUnmaskMutation() {
  const { t } = useTranslation('chat');
  const queryClient = useQueryClient();
  const client = useChatClient();
  return useMutation({
    mutationFn: ({ id, maskId }: { id: string; maskId: string }) =>
      client.threads.unmaskPii(id, maskId),
    onSuccess: async (masks, variables) => {
      const queryKey = client.keys.thread(variables.id);
      await queryClient.cancelQueries({ queryKey });
      queryClient.setQueryData<GetThreadResponseDto>(queryKey, (thread) =>
        thread
          ? { ...thread, piiMasks: mergePiiMasks(thread.piiMasks, masks) }
          : thread,
      );
      showSuccess(t('chat.piiMask.unmaskSuccess'));
    },
    onError: (error: unknown) => {
      showError(
        apiErrorCode(error) === 'THREAD_PII_MASK_NOT_FOUND'
          ? t('chat.piiMask.unmaskNotFound')
          : t('chat.piiMask.unmaskError'),
      );
    },
  }).mutate;
}

/** Reveals a masked value of the chat for good, once the user confirmed it. */
export function usePiiUnmask(threadId: string) {
  const { t } = useTranslation('chat');
  const unmask = useUnmaskMutation();
  const { confirm, dialog } = useConfirmDialog();
  const onUnmaskRequest = useCallback(
    (entry: PiiMaskEntry) =>
      confirm({
        title: t('chat.piiMask.unmaskTitle', { value: entry.value }),
        description: t('chat.piiMask.unmaskDescription'),
        confirmText: t('chat.piiMask.unmaskConfirm'),
        cancelText: t('chat.piiMask.unmaskCancel'),
        destructive: true,
        onConfirm: () => unmask({ id: threadId, maskId: entry.id }),
      }),
    [confirm, t, unmask, threadId],
  );
  return { onUnmaskRequest, dialog };
}
