import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useRouter } from '@tanstack/react-router';
import { useTranslation } from 'react-i18next';
import {
  getRecordingTemplateDefaultsControllerFindAllQueryKey,
  getRecordingTemplatesControllerFindAllQueryKey,
  getRecordingTemplatesControllerFindOneQueryKey,
  recordingTemplatesControllerUpdate,
} from '@ayunis/api-client/endpoints';
import extractErrorData from '@/shared/api/extract-error-data';
import { showError, showSuccess } from '@/shared/lib/toast';
import type { RecordingTemplateContent } from '@/features/recording-templates';

const ERROR_KEYS: Record<string, string> = {
  VALIDATION_ERROR: 'update.validationError',
  RECORDING_TEMPLATE_NOT_FOUND: 'update.notFound',
  UNAUTHORIZED_ACCESS: 'update.noPermission',
  RECORDING_TEMPLATE_BUILT_IN_READ_ONLY: 'update.noPermission',
};

export function useUpdateRecordingTemplate(templateId: string) {
  const { t } = useTranslation('recording-templates');
  const queryClient = useQueryClient();
  const router = useRouter();

  const mutation = useMutation({
    mutationFn: (content: RecordingTemplateContent) =>
      recordingTemplatesControllerUpdate(templateId, content),
    onSuccess: () => {
      showSuccess(t('update.success'));
    },
    onError: (error) => {
      try {
        const { code } = extractErrorData(error);
        showError(t(ERROR_KEYS[code] ?? 'update.error'));
      } catch {
        showError(t('update.error'));
      }
    },
    onSettled: () => {
      void queryClient.invalidateQueries({
        queryKey: getRecordingTemplatesControllerFindOneQueryKey(templateId),
      });
      void queryClient.invalidateQueries({
        queryKey: getRecordingTemplatesControllerFindAllQueryKey(),
      });
      // Defaults show the template's name.
      void queryClient.invalidateQueries({
        queryKey: getRecordingTemplateDefaultsControllerFindAllQueryKey(),
      });
      void router.invalidate();
    },
  });

  return {
    updateTemplate: mutation.mutate,
    isUpdating: mutation.isPending,
  };
}
