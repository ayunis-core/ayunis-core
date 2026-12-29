import { useQueryClient } from '@tanstack/react-query';
import type { UseFormReturn } from 'react-hook-form';
import { useTranslation } from 'react-i18next';
import {
  getEnvironmentsControllerListQueryKey,
  useEnvironmentsControllerCreate,
  type EnvironmentWithSetupTokenResponseDto,
} from '@ayunis/api-client';
import extractErrorData from '@/shared/api/extract-error-data';
import { setValidationErrors } from '@/shared/lib/set-validation-errors';
import { showError, showSuccess } from '@/shared/lib/toast';
import type { CreateEnvironmentFormData } from '@/pages/admin-settings/integrations-settings/model/environments';

export function useCreateEnvironment(
  form: UseFormReturn<CreateEnvironmentFormData>,
  onCreated: (result: EnvironmentWithSetupTokenResponseDto) => void,
) {
  const { t } = useTranslation('admin-settings-environments');
  const queryClient = useQueryClient();

  const mutation = useEnvironmentsControllerCreate({
    mutation: {
      onSuccess: (result) => {
        void queryClient.invalidateQueries({
          queryKey: getEnvironmentsControllerListQueryKey(),
        });
        showSuccess(t('toast.createSuccess'));
        onCreated(result);
      },
      onError: (error: unknown) => {
        try {
          const { code, errors } = extractErrorData(error);
          if (code === 'VALIDATION_ERROR' && errors) {
            setValidationErrors(form, errors, t, 'validation');
          } else if (code === 'ENVIRONMENT_NAME_TAKEN') {
            form.setError('name', { message: t('toast.nameTaken') });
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
    createEnvironment: (data: CreateEnvironmentFormData) =>
      mutation.mutate({
        data: {
          name: data.name,
          description: data.description.trim() || undefined,
        },
      }),
    isCreating: mutation.isPending,
  };
}
