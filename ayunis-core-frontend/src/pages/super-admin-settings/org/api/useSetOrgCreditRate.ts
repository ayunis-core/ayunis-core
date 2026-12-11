import { useQueryClient } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import {
  getSuperAdminCreditRatesControllerFindAllQueryKey,
  getSuperAdminOrgCreditRateControllerGetQueryKey,
  useSuperAdminOrgCreditRateControllerSet,
} from '@ayunis/api-client';
import extractErrorData from '@/shared/api/extract-error-data';
import { showError, showSuccess } from '@/shared/lib/toast';

export function useSetOrgCreditRate(orgId: string) {
  const { t } = useTranslation('super-admin-settings-org');
  const queryClient = useQueryClient();
  const mutation = useSuperAdminOrgCreditRateControllerSet({
    mutation: {
      onSuccess: (orgCreditRate) => {
        queryClient.setQueryData(
          getSuperAdminOrgCreditRateControllerGetQueryKey(orgId),
          orgCreditRate,
        );
        showSuccess(t('creditRate.success'));
      },
      onError: (error) => {
        try {
          const { code } = extractErrorData(error);
          switch (code) {
            case 'ORG_NOT_FOUND':
              showError(t('creditRate.orgNotFound'));
              break;
            case 'CREDIT_RATE_NOT_FOUND':
              showError(t('creditRate.creditRateNotFound'));
              break;
            default:
              showError(t('creditRate.error'));
          }
        } catch {
          showError(t('creditRate.error'));
        }
      },
      onSettled: () => {
        void queryClient.invalidateQueries({
          queryKey: getSuperAdminOrgCreditRateControllerGetQueryKey(orgId),
        });
        void queryClient.invalidateQueries({
          queryKey: getSuperAdminCreditRatesControllerFindAllQueryKey(),
        });
      },
    },
  });

  return {
    setCreditRate: (creditRateId: string | null) =>
      mutation.mutate({ orgId, data: { creditRateId } }),
    isSetting: mutation.isPending,
  };
}
