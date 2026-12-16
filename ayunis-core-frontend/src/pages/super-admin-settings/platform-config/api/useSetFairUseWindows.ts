import { zodResolver } from '@hookform/resolvers/zod';
import { useQueryClient } from '@tanstack/react-query';
import { useForm } from 'react-hook-form';
import { useTranslation } from 'react-i18next';
import {
  getSuperAdminPlatformConfigControllerGetFairUseWindowsQueryKey,
  useSuperAdminPlatformConfigControllerSetFairUseWindows,
} from '@ayunis/api-client';
import type { FairUseWindowsDto } from '@ayunis/api-client/schemas';
import {
  toFairUseWindowsDto,
  toFairUseWindowsFormValues,
} from '@/pages/super-admin-settings/platform-config/lib/fair-use-window-input';
import { createFairUseWindowsSchema } from '@/pages/super-admin-settings/platform-config/model/fairUseWindowsSchema';
import type { FairUseWindowsFormValues } from '@/pages/super-admin-settings/platform-config/model/types';
import extractErrorData from '@/shared/api/extract-error-data';
import { setValidationErrors } from '@/shared/lib/set-validation-errors';
import { showError, showSuccess } from '@/shared/lib/toast';

export default function useSetFairUseWindows(windows: FairUseWindowsDto) {
  const { t } = useTranslation('super-admin-settings-platform-config');
  const queryClient = useQueryClient();

  const form = useForm<FairUseWindowsFormValues>({
    resolver: zodResolver(createFairUseWindowsSchema(t)),
    // Saving writes both windows, so fields the admin did not touch must
    // follow refetched windows instead of reverting them on save.
    values: toFairUseWindowsFormValues(windows),
    resetOptions: { keepDirtyValues: true },
  });

  const mutation = useSuperAdminPlatformConfigControllerSetFairUseWindows({
    mutation: {
      onSuccess: (_, { data }) => {
        form.reset(toFairUseWindowsFormValues(data));
        void queryClient.invalidateQueries({
          queryKey:
            getSuperAdminPlatformConfigControllerGetFairUseWindowsQueryKey(),
        });
        showSuccess(t('fairUseWindows.updateSuccess'));
      },
      onError: (error) => {
        try {
          const { code, errors } = extractErrorData(error);
          if (code === 'VALIDATION_ERROR' && errors) {
            // The API takes the length in ms; the form edits it in a unit.
            const formErrors = errors.map((e) => ({
              ...e,
              field: e.field.replace(/\.lengthMs$/, '.length'),
            }));
            setValidationErrors(
              form,
              formErrors,
              t,
              'fairUseWindows.validation',
            );
          } else if (code === 'PLATFORM_CONFIG_INVALID_VALUE') {
            showError(t('fairUseWindows.validation.invalid'));
          } else {
            showError(t('fairUseWindows.updateError'));
          }
        } catch {
          showError(t('fairUseWindows.updateError'));
        }
      },
    },
  });

  function onSubmit(values: FairUseWindowsFormValues) {
    mutation.mutate({ data: toFairUseWindowsDto(values) });
  }

  function resetForm() {
    form.reset();
  }

  return { form, onSubmit, resetForm, isLoading: mutation.isPending };
}
