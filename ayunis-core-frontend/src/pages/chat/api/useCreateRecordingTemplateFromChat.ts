import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import {
  getRecordingTemplatesControllerFindAllQueryKey,
  recordingTemplatesControllerCreate,
} from '@ayunis/api-client/endpoints';
import type { CreateRecordingTemplateSubmission } from '@/features/recording-templates';
import extractErrorData from '@/shared/api/extract-error-data';
import { showError, showSuccess } from '@/shared/lib/toast';

/** Creates the template a chat card proposed, without leaving the chat. */
export function useCreateRecordingTemplateFromChat({
  onCreated,
}: {
  onCreated: (savedName: string) => void;
}) {
  const { t } = useTranslation('recording-templates');
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ owner, ...content }: CreateRecordingTemplateSubmission) =>
      recordingTemplatesControllerCreate({
        ...content,
        ...(owner ?? { ownerType: 'personal' }),
      }),
    onSuccess: (template) => {
      onCreated(template.name);
      showSuccess(t('create.success'));
      void queryClient.invalidateQueries({
        queryKey: getRecordingTemplatesControllerFindAllQueryKey(),
      });
    },
    onError: (error) => {
      try {
        const { code } = extractErrorData(error);
        switch (code) {
          case 'VALIDATION_ERROR':
            showError(t('create.validationError'));
            break;
          case 'UNAUTHORIZED_ACCESS':
            showError(t('create.noPermission'));
            break;
          default:
            showError(t('create.error'));
        }
      } catch {
        showError(t('create.error'));
      }
    },
  });
}
