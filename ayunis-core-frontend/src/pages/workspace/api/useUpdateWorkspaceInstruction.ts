import { useMutation, useQueryClient } from '@tanstack/react-query';
import type { UseFormReturn } from 'react-hook-form';
import { useTranslation } from 'react-i18next';
import {
  getWorkspacesControllerFindOneQueryKey,
  workspaceContextControllerUpdateInstruction,
} from '@ayunis/api-client/endpoints';
import extractErrorData from '@/shared/api/extract-error-data';
import { setValidationErrors } from '@/shared/lib/set-validation-errors';
import { showError, showSuccess } from '@/shared/lib/toast';
import type { WorkspaceInstructionFormValues } from '@/pages/workspace/model/workspaceInstructionFormSchema';
import { useInvalidateWorkspaceResources } from './useInvalidateWorkspaceResources';

export function useUpdateWorkspaceInstruction(
  workspaceId: string,
  form: UseFormReturn<WorkspaceInstructionFormValues>,
  onSuccess: () => void,
) {
  const { t } = useTranslation('workspace');
  const queryClient = useQueryClient();
  const invalidateContext = useInvalidateWorkspaceResources(workspaceId);

  const mutation = useMutation({
    mutationFn: ({ instruction }: WorkspaceInstructionFormValues) =>
      workspaceContextControllerUpdateInstruction(workspaceId, {
        instruction: instruction || null,
      }),
    onSuccess: () => {
      void queryClient.invalidateQueries({
        queryKey: getWorkspacesControllerFindOneQueryKey(workspaceId),
      });
      void invalidateContext();
      showSuccess(t('context.instructions.saveSuccess'));
      onSuccess();
    },
    onError: (error: unknown) => {
      try {
        const { code, errors } = extractErrorData(error);
        if (code === 'VALIDATION_ERROR' && errors?.length) {
          setValidationErrors(
            form,
            errors,
            t,
            'context.instructions.validation',
          );
          return;
        }
        showError(t('context.instructions.saveError'));
      } catch {
        showError(t('context.instructions.saveError'));
      }
    },
  });

  return {
    updateInstruction: (values: WorkspaceInstructionFormValues) =>
      mutation.mutate(values),
    isSavingInstruction: mutation.isPending,
  };
}
