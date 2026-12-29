import { useQueryClient } from '@tanstack/react-query';
import { useNavigate } from '@tanstack/react-router';
import { useTranslation } from 'react-i18next';
import {
  getEnvironmentsControllerGetQueryKey,
  getEnvironmentsControllerListQueryKey,
  useEnvironmentsControllerDelete,
} from '@ayunis/api-client';
import { useConfirmation } from '@/widgets/confirmation-modal';
import extractErrorData from '@/shared/api/extract-error-data';
import { showError, showSuccess } from '@/shared/lib/toast';

export function useDeleteEnvironment() {
  const { t } = useTranslation('admin-settings-environments');
  const queryClient = useQueryClient();
  const navigate = useNavigate();
  const { confirm } = useConfirmation();

  const leaveToList = (environmentId: string) => {
    queryClient.removeQueries({
      queryKey: getEnvironmentsControllerGetQueryKey(environmentId),
    });
    void queryClient.invalidateQueries({
      queryKey: getEnvironmentsControllerListQueryKey(),
    });
    void navigate({
      to: '/admin-settings/integrations',
      search: { tab: 'remote-environments' },
    });
  };

  const mutation = useEnvironmentsControllerDelete({
    mutation: {
      onSuccess: (_data, { id }) => {
        showSuccess(t('toast.deleteSuccess'));
        leaveToList(id);
      },
      onError: (error: unknown, { id }) => {
        try {
          const { code } = extractErrorData(error);
          if (code === 'ENVIRONMENT_NOT_FOUND') {
            showError(t('toast.notFound'));
            leaveToList(id);
            return;
          }
          showError(t('toast.deleteError'));
        } catch {
          showError(t('toast.deleteError'));
        }
      },
    },
  });

  function deleteEnvironment(id: string, name: string) {
    confirm({
      title: t('delete.title'),
      description: t('delete.description', { name }),
      confirmText: t('delete.confirm'),
      cancelText: t('delete.cancel'),
      variant: 'destructive',
      onConfirm: () => mutation.mutate({ id }),
    });
  }

  return { deleteEnvironment, isDeleting: mutation.isPending };
}
