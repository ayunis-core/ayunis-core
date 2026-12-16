import { useMutation, useQueryClient } from '@tanstack/react-query';
import type { TFunction } from 'i18next';
import { useTranslation } from 'react-i18next';
import {
  getRecordingTemplateDefaultsControllerFindAllQueryKey,
  getRecordingTemplatesControllerFindAllQueryKey,
  getRecordingTemplatesControllerFindOneQueryKey,
  recordingTemplatesControllerUpdate,
  useRecordingTemplatesControllerFindOne,
} from '@ayunis/api-client/endpoints';
import type { RecordingTemplateContent } from '@/features/recording-templates';
import extractErrorData from '@/shared/api/extract-error-data';
import { showError, showSuccess } from '@/shared/lib/toast';

/**
 * The template a chat card proposes to change, and saving the change. The
 * built-in template is never a valid target.
 */
export function useEditRecordingTemplateFromChat({
  templateId,
  onUpdated,
}: {
  templateId?: string;
  onUpdated: (savedName: string) => void;
}) {
  const { t } = useTranslation('recording-templates');
  const queryClient = useQueryClient();
  const { data: existingTemplate, isFetched } =
    useRecordingTemplatesControllerFindOne(templateId ?? '', {
      query: { enabled: !!templateId, staleTime: Infinity, retry: false },
    });
  const targetIsValid =
    !!existingTemplate && existingTemplate.ownerType !== 'builtIn';

  const mutation = useMutation({
    mutationFn: (content: RecordingTemplateContent) => {
      if (!existingTemplate || !targetIsValid) {
        throw new Error('Template target is unavailable');
      }
      return recordingTemplatesControllerUpdate(existingTemplate.id, content);
    },
    onSuccess: (updated) => {
      onUpdated(updated.name);
      showSuccess(t('update.success'));
      queryClient.setQueryData(
        getRecordingTemplatesControllerFindOneQueryKey(updated.id),
        updated,
      );
      void queryClient.invalidateQueries({
        queryKey: getRecordingTemplatesControllerFindAllQueryKey(),
      });
      // Defaults show the template's name.
      void queryClient.invalidateQueries({
        queryKey: getRecordingTemplateDefaultsControllerFindAllQueryKey(),
      });
    },
    onError: (error) => showUpdateError(error, t),
  });

  return {
    existingTemplate,
    targetIsValid,
    targetLookupComplete: !templateId || isFetched,
    updateTemplate: mutation.mutate,
    isPending: mutation.isPending,
  };
}

function showUpdateError(error: unknown, t: TFunction) {
  try {
    const { code } = extractErrorData(error);
    switch (code) {
      case 'VALIDATION_ERROR':
        showError(t('update.validationError'));
        break;
      case 'RECORDING_TEMPLATE_NOT_FOUND':
        showError(t('update.notFound'));
        break;
      case 'UNAUTHORIZED_ACCESS':
      case 'RECORDING_TEMPLATE_BUILT_IN_READ_ONLY':
        showError(t('update.noPermission'));
        break;
      default:
        showError(t('update.error'));
    }
  } catch {
    showError(t('update.error'));
  }
}
