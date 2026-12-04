import { useQueryClient } from '@tanstack/react-query';
import { useRouter } from '@tanstack/react-router';
import { useTranslation } from 'react-i18next';
import {
  useSkillsControllerInstallFromMarketplace,
  getSkillsControllerFindAllQueryKey,
  getWorkspaceContextControllerFindContextQueryKey,
} from '@ayunis/api-client/endpoints';
import extractErrorData from '@/shared/api/extract-error-data';
import { trackOpenPanelEvent } from '@/shared/lib/openpanel-events';
import { showError, showSuccess } from '@/shared/lib/toast';

export function useInstallFromMarketplace() {
  const { t } = useTranslation('install');
  const queryClient = useQueryClient();
  const router = useRouter();

  return useSkillsControllerInstallFromMarketplace({
    mutation: {
      onSuccess: (skill, { data }) => {
        trackOpenPanelEvent('skill_installed', {
          marketplace_slug: data.identifier,
        });
        showSuccess(t('success'));
        void queryClient.invalidateQueries({
          queryKey: getSkillsControllerFindAllQueryKey(),
        });
        if (skill.ownerType === 'workspace' && skill.workspaceId) {
          void queryClient.invalidateQueries({
            queryKey: getWorkspaceContextControllerFindContextQueryKey(
              skill.workspaceId,
            ),
          });
          void router.navigate({
            to: '/workspaces/$workspaceId/skills/$skillId',
            params: { workspaceId: skill.workspaceId, skillId: skill.id },
          });
          return;
        }
        void router.navigate({
          to: '/skills/$id',
          params: { id: skill.id },
        });
      },
      onError: (error) => {
        try {
          const { code } = extractErrorData(error);
          switch (code) {
            case 'MARKETPLACE_SKILL_NOT_FOUND':
              showError(t('error.notFound.description'));
              break;
            case 'MARKETPLACE_UNAVAILABLE':
              showError(t('error.unavailable'));
              break;
            default:
              showError(t('error.generic'));
          }
        } catch {
          showError(t('error.generic'));
        }
      },
    },
  });
}
