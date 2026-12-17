import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useRouter } from '@tanstack/react-router';
import { useTranslation } from 'react-i18next';
import {
  getRecordingTemplatesControllerFindAllQueryKey,
  recordingTemplatesControllerCreate,
} from '@ayunis/api-client/endpoints';
import extractErrorData from '@/shared/api/extract-error-data';
import { showError, showSuccess } from '@/shared/lib/toast';
import {
  personalRecordingTemplateListParams,
  workspaceRecordingTemplateListParams,
} from '@/features/recording-templates/lib/recording-template-scopes';
import type { CreateRecordingTemplateSubmission } from '@/features/recording-templates/model/types';

const ERROR_KEYS: Record<string, string> = {
  VALIDATION_ERROR: 'create.validationError',
  UNAUTHORIZED_ACCESS: 'create.noPermission',
  WORKSPACE_NOT_FOUND: 'create.noPermission',
};

/**
 * Creates a template and opens it. In a workspace the template belongs to the
 * workspace, elsewhere to the chosen owner or the user.
 */
export function useCreateRecordingTemplate(workspaceId?: string) {
  const { t } = useTranslation('recording-templates');
  const queryClient = useQueryClient();
  const router = useRouter();

  const mutation = useMutation({
    mutationFn: ({ owner, ...content }: CreateRecordingTemplateSubmission) =>
      recordingTemplatesControllerCreate({
        ...content,
        ...(workspaceId
          ? { ownerType: 'workspace', workspaceId }
          : (owner ?? { ownerType: 'personal' })),
      }),
    onSuccess: (template) => {
      void queryClient.invalidateQueries({
        queryKey: getRecordingTemplatesControllerFindAllQueryKey(
          workspaceId
            ? workspaceRecordingTemplateListParams(workspaceId)
            : personalRecordingTemplateListParams,
        ),
      });
      showSuccess(t('create.success'));
      void (workspaceId
        ? router.navigate({
            to: '/workspaces/$workspaceId/recordings/templates/$templateId',
            params: { workspaceId, templateId: template.id },
          })
        : router.navigate({
            to: '/recordings/templates/$templateId',
            params: { templateId: template.id },
          }));
    },
    onError: (error) => {
      try {
        const { code } = extractErrorData(error);
        showError(t(ERROR_KEYS[code] ?? 'create.error'));
      } catch {
        showError(t('create.error'));
      }
    },
  });

  return { createTemplate: mutation.mutateAsync };
}
