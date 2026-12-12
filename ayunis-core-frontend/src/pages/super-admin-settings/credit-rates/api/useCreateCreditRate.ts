import { useQueryClient } from '@tanstack/react-query';
import { useRouter } from '@tanstack/react-router';
import type { UseFormReturn } from 'react-hook-form';
import { useTranslation } from 'react-i18next';
import {
  getSuperAdminCreditRatesControllerFindAllQueryKey,
  useSuperAdminCreditRatesControllerCreate,
  type CreateCreditRateDto,
} from '@ayunis/api-client';
import extractErrorData from '@/shared/api/extract-error-data';
import { setValidationErrors } from '@/shared/lib/set-validation-errors';
import { showError, showSuccess } from '@/shared/lib/toast';
import type { CreditRateFormFields } from '@/pages/super-admin-settings/credit-rates/model/types';

export function useCreateCreditRate(
  form: UseFormReturn<CreditRateFormFields>,
  onSuccess?: () => void,
) {
  const { t } = useTranslation('super-admin-settings-credit-rates');
  const queryClient = useQueryClient();
  const router = useRouter();
  const mutation = useSuperAdminCreditRatesControllerCreate({
    mutation: {
      // Not idempotent: a retry after a lost response would report a
      // duplicate name for the request that succeeded.
      retry: false,
      onSuccess: () => {
        void queryClient.invalidateQueries({
          queryKey: getSuperAdminCreditRatesControllerFindAllQueryKey(),
        });
        void router.invalidate();
        showSuccess(t('toast.createSuccess'));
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
          } else {
            showError(t('toast.createError'));
          }
        } catch {
          showError(t('toast.createError'));
        }
      },
    },
  });

  return {
    createCreditRate: (data: CreateCreditRateDto) => mutation.mutate({ data }),
    isCreating: mutation.isPending,
  };
}
