import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useRouter } from '@tanstack/react-router';
import { useTranslation } from 'react-i18next';
import {
  getRecordingTemplateDefaultsControllerFindAllQueryKey,
  recordingTemplateDefaultsControllerSet,
} from '@ayunis/api-client/endpoints';
import type { CreationOwnerSelection } from '@/features/resource-ownership';
import extractErrorData from '@/shared/api/extract-error-data';
import { showError, showSuccess } from '@/shared/lib/toast';

const ERROR_KEYS: Record<string, string> = {
  RECORDING_TEMPLATE_NOT_FOUND: 'defaults.set.notFound',
  RECORDING_TEMPLATE_DEFAULT_OWNER_NOT_FOUND: 'defaults.set.noPermission',
  UNAUTHORIZED_ACCESS: 'defaults.set.noPermission',
  RECORDING_TEMPLATE_NOT_ALLOWED_AS_DEFAULT: 'defaults.set.notAllowed',
};

export function useSetRecordingTemplateDefault() {
  const { t } = useTranslation('recording-templates');
  const queryClient = useQueryClient();
  const router = useRouter();

  const mutation = useMutation({
    mutationFn: ({
      owner,
      templateId,
    }: {
      owner: CreationOwnerSelection;
      templateId: string;
    }) => recordingTemplateDefaultsControllerSet({ ...owner, templateId }),
    onSuccess: () => {
      showSuccess(t('defaults.set.success'));
    },
    onError: (error) => {
      try {
        const { code } = extractErrorData(error);
        showError(t(ERROR_KEYS[code] ?? 'defaults.set.error'));
      } catch {
        showError(t('defaults.set.error'));
      }
    },
    onSettled: () => {
      void queryClient.invalidateQueries({
        queryKey: getRecordingTemplateDefaultsControllerFindAllQueryKey(),
      });
      void router.invalidate();
    },
  });

  return {
    setDefault: mutation.mutate,
    isSettingDefault: mutation.isPending,
  };
}
