import { useQueryClient } from '@tanstack/react-query';
import type { UseFormReturn } from 'react-hook-form';
import { useTranslation } from 'react-i18next';
import {
  getFavoritesControllerFindAllQueryKey,
  getRoutinesControllerFindAllQueryKey,
  getRoutinesControllerFindOneQueryKey,
  useRoutinesControllerUpdate,
} from '@ayunis/api-client/endpoints';
import extractErrorData from '@/shared/api/extract-error-data';
import { setValidationErrors } from '@/shared/lib/set-validation-errors';
import { showError, showSuccess } from '@/shared/lib/toast';
import type {
  Routine,
  UpdateRoutineDto,
} from '@/features/routines/model/openapi';
import type { RoutineFormFields } from '@/features/routines/model/types';
import { allowedDomainsErrorMessage } from '@/features/routines/lib/allowed-domains-error';

/** Without a form (the enable switch), validation errors become a toast. */
export function useUpdateRoutine(
  form?: UseFormReturn<RoutineFormFields>,
  onSuccess?: (routine: Routine) => void,
) {
  const { t } = useTranslation('routines');
  const queryClient = useQueryClient();
  const mutation = useRoutinesControllerUpdate({
    mutation: {
      onSuccess: async (routine) => {
        const queryKey = getRoutinesControllerFindOneQueryKey(routine.id);
        // A poll started before the save would otherwise land afterwards and
        // put the previous routine back.
        await queryClient.cancelQueries({ queryKey });
        queryClient.setQueryData(queryKey, routine);
        void queryClient.invalidateQueries({
          queryKey: getRoutinesControllerFindAllQueryKey(),
        });
        // Favorite rows embed the routine name.
        void queryClient.invalidateQueries({
          queryKey: getFavoritesControllerFindAllQueryKey(),
        });
        if (form) showSuccess(t('toast.updateSuccess'));
        onSuccess?.(routine);
      },
      onError: (error: unknown) => {
        try {
          const { code, errors, metadata } = extractErrorData(error);
          switch (code) {
            case 'VALIDATION_ERROR':
              if (errors && form) {
                setValidationErrors(form, errors, t, 'validation');
              } else {
                showError(t('toast.updateError'));
              }
              break;
            case 'ROUTINE_NOT_FOUND':
              showError(t('toast.notFound'));
              break;
            case 'UNAUTHORIZED_ACCESS':
            case 'MODEL_NOT_FOUND':
            case 'ROUTINE_MODEL_MODE_UNAVAILABLE':
              showError(t('toast.modelUnavailable'));
              break;
            case 'ROUTINE_INVALID_ALLOWED_DOMAINS':
              if (form) {
                form.setError('allowedDomains', {
                  message: allowedDomainsErrorMessage(metadata, t),
                });
              } else {
                showError(allowedDomainsErrorMessage(metadata, t));
              }
              break;
            default:
              showError(t('toast.updateError'));
          }
        } catch {
          showError(t('toast.updateError'));
        }
      },
    },
  });

  return {
    updateRoutine: (id: string, data: UpdateRoutineDto) =>
      mutation.mutate({ id, data }),
    isUpdating: mutation.isPending,
  };
}
