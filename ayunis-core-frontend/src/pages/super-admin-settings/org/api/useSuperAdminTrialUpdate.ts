import {
  getSuperAdminTrialsControllerGetTrialByOrgIdQueryKey,
  useSuperAdminTrialsControllerUpdateTrial,
} from '@ayunis/api-client';
import { invalidateOrgLifecycleQueries } from './invalidateOrgLifecycleQueries';
import type { SuperAdminTrialResponseDto } from '@ayunis/api-client';
import { useForm } from 'react-hook-form';
import { z } from 'zod';
import { zodResolver } from '@hookform/resolvers/zod';
import { useTranslation } from 'react-i18next';
import { useEffect } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { useRouter } from '@tanstack/react-router';
import { showError, showSuccess } from '@/shared/lib/toast';
import extractErrorData from '@/shared/api/extract-error-data';

interface UseSuperAdminTrialUpdateProps {
  orgId: string;
  trial: SuperAdminTrialResponseDto;
}

export default function useSuperAdminTrialUpdate({
  orgId,
  trial,
}: UseSuperAdminTrialUpdateProps) {
  const { t } = useTranslation('super-admin-settings-org');
  const queryClient = useQueryClient();
  const router = useRouter();

  const form = useForm({
    resolver: zodResolver(
      z.object({
        creditAllowance: z.coerce
          .number<number>()
          .int(t('trial.updateErrorCreditAllowanceRequired'))
          .min(0, t('trial.updateErrorCreditAllowanceRequired')),
        resetUsage: z.boolean(),
      }),
    ),
    defaultValues: {
      creditAllowance: trial.creditAllowance,
      resetUsage: false,
    },
  });

  useEffect(() => {
    form.reset({
      creditAllowance: trial.creditAllowance,
      resetUsage: false,
    });
  }, [trial, form]);

  const { mutate: updateTrial, isPending } =
    useSuperAdminTrialsControllerUpdateTrial({
      mutation: {
        onSuccess: (updatedTrial) => {
          form.reset({
            creditAllowance: updatedTrial.creditAllowance,
            resetUsage: false,
          });
          showSuccess(t('trial.updateSuccess'));
        },
        onError: (error) => {
          try {
            const { code } = extractErrorData(error);
            showError(
              code === 'TRIAL_NOT_FOUND'
                ? t('trial.updateErrorNotFound')
                : t('trial.updateErrorUnexpected'),
            );
          } catch {
            // Non-AxiosError (network failure, request cancellation, etc.)
            showError(t('trial.updateErrorUnexpected'));
          }
        },
        onSettled: () => {
          void queryClient.invalidateQueries({
            queryKey:
              getSuperAdminTrialsControllerGetTrialByOrgIdQueryKey(orgId),
          });
          invalidateOrgLifecycleQueries(queryClient, orgId);
          void router.invalidate();
        },
      },
    });

  const handleSubmit = form.handleSubmit(({ creditAllowance, resetUsage }) => {
    updateTrial({
      orgId,
      data: {
        creditAllowance,
        resetUsage,
      },
    });
  });

  return { form, handleSubmit, isPending };
}
