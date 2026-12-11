import { useCallback } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import {
  getThreadsControllerFindOneQueryKey,
  useThreadsControllerUnmaskPiiMask,
} from '@/shared/api/endpoints';
import type { GetThreadResponseDto } from '@/shared/api/schemas';
import type { PiiMaskEntry } from '@/shared/ui/markdown/index';
import { showError, showSuccess } from '@/shared/lib/chat-toasts';
import { useConfirmDialog } from '@/shared/ui/confirm-dialog';
import { mergePiiMasks } from '@/shared/lib/merge-pii-masks';
import { apiErrorCode } from '@/shared/lib/api-error-code';

function useUnmaskMutation() {
  const { t } = useTranslation('chat');
  const queryClient = useQueryClient();
  return useThreadsControllerUnmaskPiiMask({
    mutation: {
      onSuccess: async (masks, variables) => {
        const queryKey = getThreadsControllerFindOneQueryKey(variables.id);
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
