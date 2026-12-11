import { zodResolver } from '@hookform/resolvers/zod';
import { useQueryClient } from '@tanstack/react-query';
import { useForm } from 'react-hook-form';
import { useTranslation } from 'react-i18next';
import {
  getSuperAdminPlatformConfigControllerGetConsumptionPricesQueryKey,
  useSuperAdminPlatformConfigControllerSetConsumptionPrices,
} from '@ayunis/api-client';
import type { ConsumptionPricesDto } from '@ayunis/api-client/schemas';
import {
  toConsumptionPricesDto,
  toConsumptionPricesFormValues,
} from '@/pages/super-admin-settings/platform-config/lib/consumption-price-input';
import { createConsumptionPricesSchema } from '@/pages/super-admin-settings/platform-config/model/consumptionPricesSchema';
import type { ConsumptionPricesFormValues } from '@/pages/super-admin-settings/platform-config/model/types';
import extractErrorData from '@/shared/api/extract-error-data';
import { setValidationErrors } from '@/shared/lib/set-validation-errors';
import { showError, showSuccess } from '@/shared/lib/toast';

export default function useSetConsumptionPrices(prices: ConsumptionPricesDto) {
  const { t } = useTranslation('super-admin-settings-platform-config');
  const queryClient = useQueryClient();

  const form = useForm<ConsumptionPricesFormValues>({
    resolver: zodResolver(createConsumptionPricesSchema(t)),
    // Saving writes both prices, so fields the admin did not touch must
    // follow refetched prices instead of reverting them on save.
    values: toConsumptionPricesFormValues(prices),
    resetOptions: { keepDirtyValues: true },
  });

  const mutation = useSuperAdminPlatformConfigControllerSetConsumptionPrices({
    mutation: {
      onSuccess: (_, { data }) => {
        form.reset(toConsumptionPricesFormValues(data));
        void queryClient.invalidateQueries({
          queryKey:
            getSuperAdminPlatformConfigControllerGetConsumptionPricesQueryKey(),
        });
        showSuccess(t('consumptionPrices.updateSuccess'));
      },
      onError: (error) => {
        try {
          const { code, errors } = extractErrorData(error);
          if (code === 'VALIDATION_ERROR' && errors) {
            setValidationErrors(
              form,
              errors,
              t,
              'consumptionPrices.validation',
            );
          } else if (code === 'PLATFORM_CONFIG_INVALID_VALUE') {
            showError(t('consumptionPrices.validation.invalid'));
          } else {
            showError(t('consumptionPrices.updateError'));
          }
        } catch {
          showError(t('consumptionPrices.updateError'));
        }
      },
    },
  });

  function onSubmit(values: ConsumptionPricesFormValues) {
    mutation.mutate({ data: toConsumptionPricesDto(values) });
  }

  function resetForm() {
    form.reset();
  }

  return { form, onSubmit, resetForm, isLoading: mutation.isPending };
}
