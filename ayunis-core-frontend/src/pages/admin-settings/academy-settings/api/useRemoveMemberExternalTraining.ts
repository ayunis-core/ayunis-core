import {
  getAcademyAccessControllerListOrgCertificatesQueryKey,
  useOrgMemberExternalTrainingControllerRemoveExternalTraining,
} from '@ayunis/api-client/endpoints';
import { useQueryClient } from '@tanstack/react-query';
import { useRouter } from '@tanstack/react-router';
import { useTranslation } from 'react-i18next';
import extractErrorData from '@/shared/api/extract-error-data';
import { showError, showSuccess } from '@/shared/lib/toast';
import { useConfirmation } from '@/widgets/confirmation-modal';

interface Member {
  userId: string;
  name: string;
}

function removeErrorKey(error: unknown): string {
  try {
    const { code } = extractErrorData(error);
    return code === 'ACADEMY_ACCESS_ORG_MEMBER_NOT_FOUND'
      ? 'externalTraining.remove.notFound'
      : 'externalTraining.remove.error';
  } catch {
    return 'externalTraining.remove.error';
  }
}

/** Removes a member's external training after the admin confirmed it. */
export function useRemoveMemberExternalTraining() {
  const { t } = useTranslation('admin-settings-academy');
  const queryClient = useQueryClient();
  const router = useRouter();
  const { confirm } = useConfirmation();

  const mutation = useOrgMemberExternalTrainingControllerRemoveExternalTraining(
    {
      mutation: {
        onSuccess: () => showSuccess(t('externalTraining.remove.success')),
        onError: (error: unknown) => showError(t(removeErrorKey(error))),
        onSettled: () => {
          void queryClient.invalidateQueries({
            queryKey: getAcademyAccessControllerListOrgCertificatesQueryKey(),
          });
          void router.invalidate();
        },
      },
    },
  );

  function removeTraining(member: Member) {
    confirm({
      title: t('externalTraining.remove.title'),
      description: t('externalTraining.remove.description', {
        name: member.name,
      }),
      confirmText: t('externalTraining.remove.confirm'),
      cancelText: t('externalTraining.remove.cancel'),
      variant: 'destructive',
      onConfirm: () => mutation.mutate({ userId: member.userId }),
    });
  }

  return { removeTraining, isRemoving: mutation.isPending };
}
