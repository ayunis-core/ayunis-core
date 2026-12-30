import { useQueryClient } from '@tanstack/react-query';
import type { UseFormReturn } from 'react-hook-form';
import { useTranslation } from 'react-i18next';
import {
  getEnvironmentsControllerGetQueryKey,
  useEnvironmentsControllerUpdate,
} from '@ayunis/api-client';
import extractErrorData from '@/shared/api/extract-error-data';
import { setValidationErrors } from '@/shared/lib/set-validation-errors';
import { showError, showSuccess } from '@/shared/lib/toast';
import { invalidateEnvironmentQueries } from '@/pages/admin-settings/environment-detail/api/invalidateEnvironmentQueries';
import {
  toEnvironmentFormFields,
  toUpdateEnvironmentDto,
} from '@/pages/admin-settings/environment-detail/lib/environment-form';
import type { EnvironmentFormFields } from '@/pages/admin-settings/environment-detail/model/types';

export function useUpdateEnvironment(
  environmentId: string,
  form: UseFormReturn<EnvironmentFormFields>,
) {
  const { t } = useTranslation('admin-settings-environments');
  const queryClient = useQueryClient();

  const mutation = useEnvironmentsControllerUpdate({
    mutation: {
      onSuccess: (environment) => {
        queryClient.setQueryData(
          getEnvironmentsControllerGetQueryKey(environmentId),
          environment,
        );
        form.reset(toEnvironmentFormFields(environment));
        invalidateEnvironmentQueries(queryClient, environmentId);
        showSuccess(t('toast.updateSuccess'));
      },
      onError: (error: unknown) => {
        try {
          const { code, errors } = extractErrorData(error);
          if (code === 'VALIDATION_ERROR' && errors) {
            setValidationErrors(form, errors, t, 'validation');
          } else if (code === 'ENVIRONMENT_NAME_TAKEN') {
            form.setError('name', { message: t('toast.nameTaken') });
          } else if (code === 'ENVIRONMENT_TEAM_NOT_FOUND') {
            showError(t('toast.teamNotFound'));
          } else if (code === 'ENVIRONMENT_NOT_FOUND') {
            showError(t('toast.notFound'));
          } else {
            showError(t('toast.updateError'));
          }
        } catch {
          showError(t('toast.updateError'));
        }
      },
    },
  });

  return {
    updateEnvironment: (fields: EnvironmentFormFields) =>
      mutation.mutate({
        id: environmentId,
        data: toUpdateEnvironmentDto(fields),
      }),
    isUpdating: mutation.isPending,
  };
}
