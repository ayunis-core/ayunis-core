import { useQueryClient } from '@tanstack/react-query';
import { useRouter } from '@tanstack/react-router';
import type { UseFormReturn } from 'react-hook-form';
import { useTranslation } from 'react-i18next';
import {
  getSuperAdminCreditRatesControllerFindAllQueryKey,
  useSuperAdminCreditRatesControllerUpdate,
  type UpdateCreditRateDto,
} from '@ayunis/api-client';
import extractErrorData from '@/shared/api/extract-error-data';
import { setValidationErrors } from '@/shared/lib/set-validation-errors';
import { showError, showSuccess } from '@/shared/lib/toast';
import type { CreditRateFormFields } from '@/pages/super-admin-settings/credit-rates/model/types';

export function useUpdateCreditRate(
  form: UseFormReturn<CreditRateFormFields>,
  onSuccess?: () => void,
) {
  const { t } = useTranslation('super-admin-settings-credit-rates');
  const queryClient = useQueryClient();
  const router = useRouter();
  const mutation = useSuperAdminCreditRatesControllerUpdate({
    mutation: {
      onSuccess: () => {
        showSuccess(t('toast.updateSuccess'));
        onSuccess?.();
      },
      onError: (error: unknown) => {
        try {
          const { code, errors } = extractErrorData(error);
          if (code === 'VALIDATION_ERROR' && errors) {
            setValidationErrors(form, errors, t, 'validation');
          } else if (code === 'DUPLICATE_CREDIT_RATE_NAME') {
            form.setError('name', { message: t('validation.name.duplicate') });
          } else if (code === 'CREDIT_RATE_DEFAULT_CONFLICT') {
            showError(t('toast.defaultConflict'));
          } else if (code === 'CREDIT_RATE_NOT_FOUND') {
            showError(t('toast.notFound'));
          } else {
            showError(t('toast.updateError'));
          }
        } catch {
          showError(t('toast.updateError'));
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
    updateCreditRate: (id: string, data: UpdateCreditRateDto) =>
      mutation.mutate({ id, data }),
    isUpdating: mutation.isPending,
  };
}
