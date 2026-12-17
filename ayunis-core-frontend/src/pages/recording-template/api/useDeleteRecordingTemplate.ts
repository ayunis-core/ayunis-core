import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useRouter } from '@tanstack/react-router';
import { useTranslation } from 'react-i18next';
import {
  getRecordingTemplateDefaultsControllerFindAllQueryKey,
  getRecordingTemplatesControllerFindAllQueryKey,
  getRecordingTemplatesControllerFindOneQueryKey,
  recordingTemplatesControllerDelete,
} from '@ayunis/api-client/endpoints';
import extractErrorData from '@/shared/api/extract-error-data';
import { showError, showSuccess } from '@/shared/lib/toast';

const ERROR_KEYS: Record<string, string> = {
  RECORDING_TEMPLATE_NOT_FOUND: 'delete.notFound',
  UNAUTHORIZED_ACCESS: 'delete.noPermission',
  RECORDING_TEMPLATE_BUILT_IN_READ_ONLY: 'delete.noPermission',
};

/** Deletes the template and goes back to the list it was opened from. */
export function useDeleteRecordingTemplate(
  templateId: string,
  workspaceId?: string,
) {
  const { t } = useTranslation('recording-templates');
  const queryClient = useQueryClient();
  const router = useRouter();

  const mutation = useMutation({
    mutationFn: () => recordingTemplatesControllerDelete(templateId),
    onSuccess: async () => {
      void queryClient.invalidateQueries({
        queryKey: getRecordingTemplatesControllerFindAllQueryKey(),
      });
      // Defaults pointing at the template went with it.
      void queryClient.invalidateQueries({
        queryKey: getRecordingTemplateDefaultsControllerFindAllQueryKey(),
      });
      showSuccess(t('delete.success'));
      await (workspaceId
        ? router.navigate({
            to: '/workspaces/$workspaceId/recordings/templates',
            params: { workspaceId },
          })
        : router.navigate({ to: '/recordings/templates' }));
      // Only once the page is left, so opening the template again cannot show
      // it from the cache.
      queryClient.removeQueries({
        queryKey: getRecordingTemplatesControllerFindOneQueryKey(templateId),
      });
    },
    onError: (error) => {
      try {
        const { code } = extractErrorData(error);
        showError(t(ERROR_KEYS[code] ?? 'delete.error'));
      } catch {
        showError(t('delete.error'));
      }
    },
  });

  return {
    deleteTemplate: mutation.mutate,
    isDeleting: mutation.isPending,
  };
}
