import {
  getSuperAdminTrialsControllerGetTrialByOrgIdQueryKey,
  useSuperAdminTrialsControllerCreateTrial,
} from '@ayunis/api-client';
import { invalidateOrgLifecycleQueries } from './invalidateOrgLifecycleQueries';
import { useForm } from 'react-hook-form';
import { z } from 'zod';
import { zodResolver } from '@hookform/resolvers/zod';
import { useTranslation } from 'react-i18next';
import { showError, showSuccess } from '@/shared/lib/toast';
import extractErrorData from '@/shared/api/extract-error-data';
import { useQueryClient } from '@tanstack/react-query';
import { useRouter } from '@tanstack/react-router';

interface UseSuperAdminTrialCreateProps {
  orgId: string;
}

export default function useSuperAdminTrialCreate({
  orgId,
}: UseSuperAdminTrialCreateProps) {
  const { t } = useTranslation('super-admin-settings-org');
  const queryClient = useQueryClient();
  const router = useRouter();

  const form = useForm({
    resolver: zodResolver(
      z.object({
        creditAllowance: z.coerce
          .number<number>()
          .int(t('trial.createErrorCreditAllowanceRequired'))
          .min(1, t('trial.createErrorCreditAllowanceRequired')),
      }),
    ),
    defaultValues: {
      creditAllowance: 15_000_000,
    },
  });

  const { mutate: createTrial } = useSuperAdminTrialsControllerCreateTrial({
    mutation: {
      onSuccess: () => {
        form.reset();
        showSuccess(t('trial.createSuccess'));
      },
      onError: (error) => {
        try {
          const { code } = extractErrorData(error);
          showError(
            code === 'TRIAL_ALREADY_EXISTS'
              ? t('trial.createErrorAlreadyExists')
              : t('trial.createErrorUnexpected'),
          );
        } catch {
          // Non-AxiosError (network failure, request cancellation, etc.)
          showError(t('trial.createErrorUnexpected'));
        }
      },
      onSettled: () => {
        void queryClient.invalidateQueries({
          queryKey: getSuperAdminTrialsControllerGetTrialByOrgIdQueryKey(orgId),
        });
        invalidateOrgLifecycleQueries(queryClient, orgId);
        void router.invalidate();
      },
    },
  });

  const handleSubmit = form.handleSubmit(({ creditAllowance }) => {
    createTrial({
      data: {
        orgId,
        creditAllowance,
      },
    });
  });

  return { form, handleSubmit };
}
