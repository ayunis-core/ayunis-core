import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useRouter } from '@tanstack/react-router';
import { useTranslation } from 'react-i18next';
import {
  getSkillsControllerFindAllQueryKey,
  skillsControllerCreate,
} from '@ayunis/api-client/endpoints';
import extractErrorData from '@/shared/api/extract-error-data';
import { trackOpenPanelEvent } from '@/shared/lib/openpanel-events';
import { showError } from '@/shared/lib/toast';
import { personalSkillListParams } from '@/shared/api/skill-scopes';
import type { OwnerSelection } from '@/features/resource-ownership';

function duplicateNameMessage(owner: OwnerSelection | undefined): string {
  return !owner || owner.ownerType === 'personal'
    ? 'create.duplicateNamePersonal'
    : 'create.duplicateNameOwner';
}

export type CreateSkillData = {
  name: string;
  shortDescription: string;
  instructions: string;
  owner?: OwnerSelection;
};

export function useCreateSkill() {
  const { t } = useTranslation('skills');
  const queryClient = useQueryClient();
  const router = useRouter();
  const mutation = useMutation({
    mutationFn: ({ owner, ...data }: CreateSkillData) =>
      skillsControllerCreate({
        ...data,
        ...(owner ?? { ownerType: 'personal' }),
      }),
    onSuccess: (data) => {
      trackOpenPanelEvent('skill_created', { workspace_context: false });
      void queryClient.invalidateQueries({
        queryKey: getSkillsControllerFindAllQueryKey(personalSkillListParams),
      });
      void router.navigate({ to: '/skills/$id', params: { id: data.id } });
    },
    onError: (error, variables) => {
      try {
        const { code } = extractErrorData(error);
        showError(
          t(
            code === 'DUPLICATE_SKILL_NAME'
              ? duplicateNameMessage(variables.owner)
              : 'create.error',
          ),
        );
      } catch {
        showError(t('create.error'));
      }
    },
    onSettled: () => {
      void queryClient.invalidateQueries({
        queryKey: getSkillsControllerFindAllQueryKey(personalSkillListParams),
      });
      void router.invalidate();
    },
  });

  return {
    createSkill: mutation.mutateAsync,
    isLoading: mutation.isPending,
  };
}
