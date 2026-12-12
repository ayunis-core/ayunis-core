import { useQueryClient } from '@tanstack/react-query';
import { useRouter } from '@tanstack/react-router';
import { useTranslation } from 'react-i18next';
import {
  getSuperAdminCreditRatesControllerFindAllQueryKey,
  useSuperAdminCreditRatesControllerDelete,
} from '@ayunis/api-client';
import extractErrorData from '@/shared/api/extract-error-data';
import { showError, showSuccess } from '@/shared/lib/toast';

export function useDeleteCreditRate() {
  const { t } = useTranslation('super-admin-settings-credit-rates');
  const queryClient = useQueryClient();
  const router = useRouter();
  const mutation = useSuperAdminCreditRatesControllerDelete({
    mutation: {
      // Not idempotent: a retry after a lost response would report a
      // missing credit rate for the request that succeeded.
      retry: false,
      onSuccess: () => {
        showSuccess(t('toast.deleteSuccess'));
      },
      onError: (error: unknown) => {
        try {
          const { code, metadata } = extractErrorData(error);
          if (code === 'CREDIT_RATE_NOT_FOUND') {
            showError(t('toast.notFound'));
          } else if (code === 'CREDIT_RATE_IN_USE') {
            showError(t('toast.inUse', { count: Number(metadata?.orgCount) }));
          } else {
            showError(t('toast.deleteError'));
          }
        } catch {
          showError(t('toast.deleteError'));
        }
      },
      onSettled: () => {
        void queryClient.invalidateQueries({
          queryKey: getSuperAdminCreditRatesControllerFindAllQueryKey(),
        });
        void router.invalidate();
      },
    },
  });

  return {
    deleteCreditRate: (id: string) => mutation.mutate({ id }),
    isDeleting: mutation.isPending,
  };
}
