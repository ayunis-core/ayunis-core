import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useRouter } from '@tanstack/react-router';
import { useTranslation } from 'react-i18next';
import {
  getRecordingTemplateDefaultsControllerFindAllQueryKey,
  recordingTemplateDefaultsControllerClear,
} from '@ayunis/api-client/endpoints';
import type { CreationOwnerSelection } from '@/features/resource-ownership';
import extractErrorData from '@/shared/api/extract-error-data';
import { showError, showSuccess } from '@/shared/lib/toast';

const ERROR_KEYS: Record<string, string> = {
  RECORDING_TEMPLATE_DEFAULT_OWNER_NOT_FOUND: 'defaults.clear.noPermission',
  UNAUTHORIZED_ACCESS: 'defaults.clear.noPermission',
};

/** The owner's meetings then start with the organisation's default again. */
export function useClearRecordingTemplateDefault() {
  const { t } = useTranslation('recording-templates');
  const queryClient = useQueryClient();
  const router = useRouter();

  const mutation = useMutation({
    mutationFn: (owner: CreationOwnerSelection) =>
      recordingTemplateDefaultsControllerClear(owner),
    onSuccess: () => {
      showSuccess(t('defaults.clear.success'));
    },
    onError: (error) => {
      try {
        const { code } = extractErrorData(error);
        showError(t(ERROR_KEYS[code] ?? 'defaults.clear.error'));
      } catch {
        showError(t('defaults.clear.error'));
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
    clearDefault: mutation.mutate,
    isClearingDefault: mutation.isPending,
  };
}
