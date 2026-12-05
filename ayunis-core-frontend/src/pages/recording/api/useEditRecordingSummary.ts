import { useQueryClient } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import type { UseFormReturn } from 'react-hook-form';
import {
  getRecordingSummaryControllerSummaryQueryKey,
  useRecordingSummaryControllerEdit,
} from '@ayunis/api-client/endpoints';
import extractErrorData from '@/shared/api/extract-error-data';
import { trackOpenPanelEvent } from '@/shared/lib/openpanel-events';
import { setValidationErrors } from '@/shared/lib/set-validation-errors';
import { showError, showSuccess } from '@/shared/lib/toast';
import type { EditRecordingSummaryFormValues } from '@/pages/recording/model/editRecordingSummaryFormSchema';

const ERROR_KEYS: Record<string, string> = {
  RECORDING_NOT_FOUND: 'detail.summary.edit.notFound',
  RECORDING_SUMMARY_NOT_EDITABLE: 'detail.summary.edit.notEditable',
  UNAUTHORIZED_ACCESS: 'detail.summary.edit.noPermission',
};

export function useEditRecordingSummary(
  recordingId: string,
  form: UseFormReturn<EditRecordingSummaryFormValues>,
  onSuccess: () => void,
) {
  const { t } = useTranslation('recordings');
  const queryClient = useQueryClient();

  const mutation = useRecordingSummaryControllerEdit({
    mutation: {
      onSuccess: (summary) => {
        queryClient.setQueryData(
          getRecordingSummaryControllerSummaryQueryKey(recordingId),
          summary,
        );
        trackOpenPanelEvent('productive_outcome', {
          outcome_type: 'summary_edited',
          output_type: 'recording_summary',
          origin: 'recording',
        });
        showSuccess(t('detail.summary.edit.success'));
        onSuccess();
      },
      onError: (error: unknown) => {
        try {
          const { code, errors } = extractErrorData(error);
          if (code === 'VALIDATION_ERROR' && errors) {
            setValidationErrors(
              form,
              errors,
              t,
              'detail.summary.edit.validation',
            );
            return;
          }
          showError(t(ERROR_KEYS[code] ?? 'detail.summary.edit.error'));
        } catch {
          showError(t('detail.summary.edit.error'));
        }
      },
    },
  });

  return {
    editSummary: (values: EditRecordingSummaryFormValues) =>
      mutation.mutate({ id: recordingId, data: values }),
    isSaving: mutation.isPending,
  };
}
