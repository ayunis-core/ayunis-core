import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import {
  getRecordingsControllerFindOneQueryKey,
  recordingSummaryControllerAdd,
} from '@ayunis/api-client/endpoints';
import extractErrorData from '@/shared/api/extract-error-data';
import { showError } from '@/shared/lib/toast';

const ERROR_KEYS: Record<string, string> = {
  RECORDING_NOT_FOUND: 'detail.summary.add.notFound',
  RECORDING_SUMMARY_ALREADY_EXISTS: 'detail.summary.add.alreadyExists',
  RECORDING_TRANSCRIPT_NOT_READY: 'detail.summary.add.transcriptNotReady',
  RECORDING_TEMPLATE_NOT_FOUND: 'detail.summary.add.templateNotFound',
  RECORDING_TEMPLATE_NOT_USABLE: 'detail.summary.add.templateNotUsable',
  UNAUTHORIZED_ACCESS: 'detail.summary.add.noPermission',
};

/**
 * "Add minutes": queues minutes from a template and hands their id over once
 * the recording lists them. A failed request re-reads the recording too: the
 * minutes may exist although queueing them failed, or have been added
 * elsewhere.
 */
export function useAddRecordingSummary(
  recordingId: string,
  onAdded: (summaryId: string) => void,
) {
  const { t } = useTranslation('recordings');
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (templateId: string) =>
      recordingSummaryControllerAdd(recordingId, { templateId }),
    onSuccess: async (summary) => {
      await queryClient.invalidateQueries({
        queryKey: getRecordingsControllerFindOneQueryKey(recordingId),
      });
      onAdded(summary.id);
    },
    onError: (error) => {
      void queryClient.invalidateQueries({
        queryKey: getRecordingsControllerFindOneQueryKey(recordingId),
      });
      try {
        const { code } = extractErrorData(error);
        showError(t(ERROR_KEYS[code] ?? 'detail.summary.add.error'));
      } catch {
        showError(t('detail.summary.add.error'));
      }
    },
  });
}
