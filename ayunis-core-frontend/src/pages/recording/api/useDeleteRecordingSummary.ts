import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import {
  getRecordingSummaryControllerSummaryQueryKey,
  getRecordingsControllerFindOneQueryKey,
  recordingSummaryControllerDelete,
} from '@ayunis/api-client/endpoints';
import extractErrorData from '@/shared/api/extract-error-data';
import { showError, showSuccess } from '@/shared/lib/toast';

const ERROR_KEYS: Record<string, string> = {
  RECORDING_NOT_FOUND: 'detail.summary.delete.notFound',
  RECORDING_SUMMARY_NOT_FOUND: 'detail.summary.delete.notFound',
  UNAUTHORIZED_ACCESS: 'detail.summary.delete.noPermission',
};

export function useDeleteRecordingSummary(recordingId: string) {
  const { t } = useTranslation('recordings');
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (summaryId: string) =>
      recordingSummaryControllerDelete(recordingId, summaryId),
    onSuccess: (_result, summaryId) => {
      queryClient.removeQueries({
        queryKey: getRecordingSummaryControllerSummaryQueryKey(
          recordingId,
          summaryId,
        ),
      });
      void queryClient.invalidateQueries({
        queryKey: getRecordingsControllerFindOneQueryKey(recordingId),
      });
      showSuccess(t('detail.summary.delete.success'));
    },
    onError: (error) => {
      try {
        const { code } = extractErrorData(error);
        showError(t(ERROR_KEYS[code] ?? 'detail.summary.delete.error'));
      } catch {
        showError(t('detail.summary.delete.error'));
      }
    },
  });
}
