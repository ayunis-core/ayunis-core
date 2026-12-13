import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import {
  getRoutinesControllerFindAllQueryKey,
  getRoutinesControllerFindOneQueryKey,
  routinesControllerRunNow,
} from '@ayunis/api-client/endpoints';
import extractErrorData from '@/shared/api/extract-error-data';
import { expectActiveThreadRun } from '@/features/thread-run';
import { showError, showSuccess } from '@/shared/lib/toast';

export function useRunRoutineNow() {
  const { t } = useTranslation('routines');
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (id: string) => {
      await routinesControllerRunNow(id);
    },
    onSuccess: (_, id) => {
      void queryClient.invalidateQueries({
        queryKey: getRoutinesControllerFindAllQueryKey(),
      });
      void queryClient.invalidateQueries({
        queryKey: getRoutinesControllerFindOneQueryKey(id),
      });
      expectActiveThreadRun(queryClient);
      showSuccess(t('toast.runStarted'));
    },
    onError: (error) => {
      try {
        const { code } = extractErrorData(error);
        showError(
          t(code === 'ROUTINE_NOT_FOUND' ? 'toast.notFound' : 'toast.runError'),
        );
      } catch {
        showError(t('toast.runError'));
      }
    },
  });
}
