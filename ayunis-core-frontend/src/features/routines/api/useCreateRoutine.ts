import { useQueryClient } from '@tanstack/react-query';
import type { UseFormReturn } from 'react-hook-form';
import { useTranslation } from 'react-i18next';
import {
  getRoutinesControllerFindAllQueryKey,
  useRoutinesControllerCreate,
} from '@ayunis/api-client/endpoints';
import extractErrorData from '@/shared/api/extract-error-data';
import { trackOpenPanelEvent } from '@/shared/lib/openpanel-events';
import { setValidationErrors } from '@/shared/lib/set-validation-errors';
import { showError, showSuccess } from '@/shared/lib/toast';
import type {
  CreateRoutineDto,
  Routine,
} from '@/features/routines/model/openapi';
import type { RoutineFormFields } from '@/features/routines/model/types';
import { allowedDomainsErrorMessage } from '@/features/routines/lib/allowed-domains-error';
import { sentModelChoice } from '@/features/routines/lib/routine-form-values';

export function useCreateRoutine(
  form: UseFormReturn<RoutineFormFields>,
  onSuccess?: (routine: Routine) => void,
) {
  const { t } = useTranslation('routines');
  const queryClient = useQueryClient();
  const mutation = useRoutinesControllerCreate({
    mutation: {
      onSuccess: (routine, { data }) => {
        void queryClient.invalidateQueries({
          queryKey: getRoutinesControllerFindAllQueryKey(),
        });
        trackOpenPanelEvent('routine_created', {
          frequency: routine.schedule.frequency,
          internet_access: routine.internetAccess,
          mode: sentModelChoice(data),
        });
        showSuccess(t('toast.createSuccess'));
        onSuccess?.(routine);
      },
      onError: (error: unknown) => {
        try {
          const { code, errors, metadata } = extractErrorData(error);
          switch (code) {
            case 'VALIDATION_ERROR':
              if (errors) setValidationErrors(form, errors, t, 'validation');
              else showError(t('toast.createError'));
              break;
            case 'ROUTINE_ALREADY_CREATED':
              showError(t('toast.alreadyCreated'));
              void queryClient.invalidateQueries({
                queryKey: getRoutinesControllerFindAllQueryKey(),
              });
              break;
            case 'UNAUTHORIZED_ACCESS':
            case 'MODEL_NOT_FOUND':
            case 'ROUTINE_MODEL_MODE_UNAVAILABLE':
              showError(t('toast.modelUnavailable'));
              break;
            case 'ROUTINE_INVALID_ALLOWED_DOMAINS':
              form.setError('allowedDomains', {
                message: allowedDomainsErrorMessage(metadata, t),
              });
              break;
            default:
              showError(t('toast.createError'));
          }
        } catch {
          showError(t('toast.createError'));
        }
      },
    },
  });

  return {
    createRoutine: (data: CreateRoutineDto) => mutation.mutate({ data }),
    isCreating: mutation.isPending,
  };
}
