import { useQueryClient } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import {
  getEnvironmentsControllerGetQueryKey,
  useEnvironmentsControllerDisconnect,
} from '@ayunis/api-client';
import { useConfirmation } from '@/widgets/confirmation-modal';
import extractErrorData from '@/shared/api/extract-error-data';
import { showError, showSuccess } from '@/shared/lib/toast';
import { invalidateEnvironmentQueries } from '@/pages/admin-settings/environment-detail/api/invalidateEnvironmentQueries';

export function useDisconnectEnvironment(environmentId: string) {
  const { t } = useTranslation('admin-settings-environments');
  const queryClient = useQueryClient();
  const { confirm } = useConfirmation();

  const mutation = useEnvironmentsControllerDisconnect({
    mutation: {
      onSuccess: (environment) => {
        queryClient.setQueryData(
          getEnvironmentsControllerGetQueryKey(environmentId),
          environment,
        );
        invalidateEnvironmentQueries(queryClient, environmentId);
        showSuccess(t('toast.disconnectSuccess'));
      },
      onError: (error: unknown) => {
        try {
          const { code } = extractErrorData(error);
          showError(
            code === 'ENVIRONMENT_NOT_FOUND'
              ? t('toast.notFound')
              : t('toast.disconnectError'),
          );
        } catch {
          showError(t('toast.disconnectError'));
        }
      },
    },
  });

  function disconnectEnvironment(name: string) {
    confirm({
      title: t('disconnect.title'),
      description: t('disconnect.description', { name }),
      confirmText: t('disconnect.confirm'),
      cancelText: t('disconnect.cancel'),
      variant: 'destructive',
      onConfirm: () => mutation.mutate({ id: environmentId }),
    });
  }

  return { disconnectEnvironment, isDisconnecting: mutation.isPending };
}
