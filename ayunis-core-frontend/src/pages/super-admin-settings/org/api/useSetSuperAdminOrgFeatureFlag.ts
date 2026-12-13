import { useQueryClient } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import {
  getAppControllerFeatureTogglesQueryKey,
  getSuperAdminOrgFeatureFlagsControllerGetOrgFeatureFlagsQueryKey,
  useSuperAdminOrgFeatureFlagsControllerSetOrgFeatureFlag,
} from '@ayunis/api-client';
import type { SettableFeatureFlag } from '@ayunis/api-client/schemas';
import extractErrorData from '@/shared/api/extract-error-data';
import { showError, showSuccess } from '@/shared/lib/toast';

/** One per flag, so each flag's select stays disabled until its own save settles. */
export function useSetSuperAdminOrgFeatureFlag(
  orgId: string,
  flag: SettableFeatureFlag,
) {
  const { t } = useTranslation('super-admin-settings-feature-flags');
  const queryClient = useQueryClient();
  const mutation = useSuperAdminOrgFeatureFlagsControllerSetOrgFeatureFlag({
    mutation: {
      onSuccess: () => {
        showSuccess(t('toast.success', { flag: t(`flags.${flag}`) }));
      },
      onError: (error) => {
        const name = t(`flags.${flag}`);
        try {
          const { code } = extractErrorData(error);
          switch (code) {
            case 'FEATURE_FLAG_SET_BY_SERVER_CONFIG':
              showError(t('toast.setByServerConfig', { flag: name }));
              break;
            case 'ORG_NOT_FOUND':
              showError(t('toast.orgNotFound'));
              break;
            default:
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
              getSuperAdminOrgFeatureFlagsControllerGetOrgFeatureFlagsQueryKey(
                orgId,
              ),
          }),
          // The viewed org may be the super admin's own.
          queryClient.invalidateQueries({
            queryKey: getAppControllerFeatureTogglesQueryKey(),
          }),
        ]),
    },
  });

  return {
    setOrgFeatureFlag: (enabled: boolean | null) =>
      mutation.mutate({ orgId, flag, data: { enabled } }),
    isSaving: mutation.isPending,
  };
}
