import { useQueryClient } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import {
  useEnvironmentsControllerIssueSetupToken,
  type EnvironmentWithSetupTokenResponseDto,
} from '@ayunis/api-client';
import extractErrorData from '@/shared/api/extract-error-data';
import { showError } from '@/shared/lib/toast';
import { invalidateEnvironmentQueries } from '@/pages/admin-settings/environment-detail/api/invalidateEnvironmentQueries';

export function useIssueEnvironmentSetupToken(
  environmentId: string,
  onIssued: (result: EnvironmentWithSetupTokenResponseDto) => void,
) {
  const { t } = useTranslation('admin-settings-environments');
  const queryClient = useQueryClient();

  const mutation = useEnvironmentsControllerIssueSetupToken({
    mutation: {
      onSuccess: (result) => {
        invalidateEnvironmentQueries(queryClient, environmentId);
        onIssued(result);
      },
      onError: (error: unknown) => {
        try {
          const { code } = extractErrorData(error);
          showError(
            code === 'ENVIRONMENT_NOT_FOUND'
              ? t('toast.notFound')
              : t('toast.tokenError'),
          );
        } catch {
          showError(t('toast.tokenError'));
        }
      },
    },
  });

  return {
    issueSetupToken: () => mutation.mutate({ id: environmentId }),
    isIssuing: mutation.isPending,
  };
}
