import { useQueryClient } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import {
  getAppControllerFeatureTogglesQueryKey,
  getSuperAdminFeatureFlagsControllerGetPlatformFeatureFlagsQueryKey,
  useSuperAdminFeatureFlagsControllerSetPlatformFeatureFlag,
} from '@ayunis/api-client';
import type { SettableFeatureFlag } from '@ayunis/api-client/schemas';
import extractErrorData from '@/shared/api/extract-error-data';
import { showError, showSuccess } from '@/shared/lib/toast';

/** One per flag, so each flag's select stays disabled until its own save settles. */
export function useSetPlatformFeatureFlag(flag: SettableFeatureFlag) {
  const { t } = useTranslation('super-admin-settings-feature-flags');
  const queryClient = useQueryClient();
  const mutation = useSuperAdminFeatureFlagsControllerSetPlatformFeatureFlag({
    mutation: {
      onSuccess: () => {
        showSuccess(t('toast.success', { flag: t(`flags.${flag}`) }));
      },
      onError: (error) => {
        const name = t(`flags.${flag}`);
        try {
          const { code } = extractErrorData(error);
          if (code === 'FEATURE_FLAG_SET_BY_SERVER_CONFIG') {
            showError(t('toast.setByServerConfig', { flag: name }));
          } else {
            showError(t('toast.error', { flag: name }));
          }
        } catch {
          showError(t('toast.error', { flag: name }));
        }
      },
      onSettled: () =>
        Promise.all([
          queryClient.invalidateQueries({
            queryKey:
              getSuperAdminFeatureFlagsControllerGetPlatformFeatureFlagsQueryKey(),
          }),
          // The super admin's own org may follow the platform setting.
          queryClient.invalidateQueries({
            queryKey: getAppControllerFeatureTogglesQueryKey(),
          }),
        ]),
    },
  });

  return {
    setPlatformFeatureFlag: (enabled: boolean | null) =>
      mutation.mutate({ flag, data: { enabled } }),
    isSaving: mutation.isPending,
  };
}
