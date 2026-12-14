import {
  getAcademyAccessControllerListOrgCertificatesQueryKey,
  getOrgMemberExternalTrainingControllerGetExternalTrainingQueryKey,
  getOrgMemberExternalTrainingControllerSetExternalTrainingMutationKey,
  useOrgMemberExternalTrainingControllerGetExternalTraining,
  useOrgMemberExternalTrainingControllerSetExternalTraining,
} from '@ayunis/api-client/endpoints';
import { useIsMutating, useQueryClient } from '@tanstack/react-query';
import { useRouter } from '@tanstack/react-router';
import type { UseFormReturn } from 'react-hook-form';
import { useTranslation } from 'react-i18next';
import extractErrorData from '@/shared/api/extract-error-data';
import { showError, showSuccess } from '@/shared/lib/toast';
import type { ExternalTrainingFormFields } from '@/pages/admin-settings/academy-settings/model/external-training';

/** Backend rejections of the date itself, shown on the date field. */
const FIELD_ERROR_KEYS: Record<string, string> = {
  EXTERNAL_TRAINING_DATE_IN_FUTURE: 'externalTraining.validation.inFuture',
  EXTERNAL_TRAINING_DATE_OUTSIDE_VALIDITY:
    'externalTraining.validation.outsideValidity',
};

const TOAST_ERROR_KEYS: Record<string, string> = {
  ACADEMY_ACCESS_ORG_MEMBER_NOT_FOUND: 'externalTraining.error.notFound',
};

export function useMemberExternalTraining(userId: string | null) {
  const { data, isPending, isError } =
    useOrgMemberExternalTrainingControllerGetExternalTraining(userId ?? '', {
      query: {
        queryKey:
          getOrgMemberExternalTrainingControllerGetExternalTrainingQueryKey(
            userId ?? '',
          ),
        enabled: userId !== null,
        // The dialog edits this state, so it must not start from a cached copy.
        staleTime: 0,
        gcTime: 0,
        // A refetch behind the open dialog would reset a date the admin has not saved yet.
        refetchOnWindowFocus: false,
        refetchOnReconnect: false,
      },
    });

  // A paused query (offline) is pending without fetching, and still has nothing to show.
  const isLoading = userId !== null && isPending;
  return { training: data, isLoading, isError };
}

/** The message for the date field, when the backend rejected the date. */
function fieldErrorKeyOf(error: unknown): string | null {
  try {
    return FIELD_ERROR_KEYS[extractErrorData(error).code] ?? null;
  } catch {
    return null;
  }
}

function toastErrorKey(error: unknown): string {
  try {
    const { code } = extractErrorData(error);
    return TOAST_ERROR_KEYS[code] ?? 'externalTraining.error.generic';
  } catch {
    return 'externalTraining.error.generic';
  }
}

/** Whether any save is in flight, for the dialog shell that outlives the form. */
export function useIsSavingExternalTraining(): boolean {
  const mutationKey =
    getOrgMemberExternalTrainingControllerSetExternalTrainingMutationKey();
  return useIsMutating({ mutationKey }) > 0;
}

/**
 * Saves one member's external training. Refreshing the overview and the toasts follow
 * every save. Closing the dialog and marking a field belong to the form that
 * started the save, so they are passed to `mutate` and never run once that
 * form is gone.
 */
export function useSaveMemberExternalTraining(
  form: UseFormReturn<ExternalTrainingFormFields>,
) {
  const { t } = useTranslation('admin-settings-academy');
  const queryClient = useQueryClient();
  const router = useRouter();

  const mutation = useOrgMemberExternalTrainingControllerSetExternalTraining({
    mutation: {
      onSuccess: () => {
        void queryClient.invalidateQueries({
          queryKey: getAcademyAccessControllerListOrgCertificatesQueryKey(),
        });
        void router.invalidate();
        showSuccess(t('externalTraining.saved'));
      },
      onError: (error: unknown) => {
        if (fieldErrorKeyOf(error) === null) {
          showError(t(toastErrorKey(error)));
        }
      },
    },
  });

  function save(userId: string, completedOn: string, onSaved: () => void) {
    mutation.mutate(
      { userId, data: { completedOn } },
      {
        onSuccess: onSaved,
        onError: (error: unknown) => {
          const messageKey = fieldErrorKeyOf(error);
          if (messageKey)
            form.setError('completedOn', { message: t(messageKey) });
        },
      },
    );
  }

  return { save, isSaving: mutation.isPending };
}
