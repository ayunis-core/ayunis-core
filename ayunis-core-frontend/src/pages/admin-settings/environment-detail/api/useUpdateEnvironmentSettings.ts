import { useQueryClient } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import {
  useEnvironmentsControllerUpdate,
  type UpdateEnvironmentDto,
} from '@ayunis/api-client';
import extractErrorData from '@/shared/api/extract-error-data';
import { showError, showSuccess } from '@/shared/lib/toast';
import { patchCachedEnvironment } from '@/pages/admin-settings/environment-detail/api/patchCachedEnvironment';

export type EnvironmentSettingsChange = Pick<
  UpdateEnvironmentDto,
  'assignments' | 'confirmations'
>;

/**
 * Saves a switch the moment it changes. While the request runs, `pending`
 * holds the sent values for display; on failure the cached environment, and
 * so the switch, stays as it was.
 */
export function useUpdateEnvironmentSettings(environmentId: string) {
  const { t } = useTranslation('admin-settings-environments');
  const queryClient = useQueryClient();

  const mutation = useEnvironmentsControllerUpdate({
    mutation: {
      onSuccess: (environment, { data }) => {
        patchCachedEnvironment(queryClient, environmentId, {
          ...(data.assignments && { assignments: environment.assignments }),
          ...(data.confirmations && {
            confirmations: environment.confirmations,
          }),
        });
        showSuccess(t('toast.updateSuccess'));
      },
      onError: (error: unknown) => {
        try {
          const { code } = extractErrorData(error);
          if (code === 'ENVIRONMENT_TEAM_NOT_FOUND') {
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
    updateSettings: (data: EnvironmentSettingsChange) =>
      mutation.mutate({ id: environmentId, data }),
    pending: mutation.isPending ? mutation.variables.data : undefined,
    isUpdating: mutation.isPending,
  };
}
