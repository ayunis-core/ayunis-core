import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import {
  getModelsControllerGetAvailableLanguageModelsQueryKey,
  getModelsControllerGetPermittedLanguageModelsQueryKey,
  getOnboardingControllerGetOnboardingStageQueryKey,
  onboardingControllerCompleteOrgSetup,
} from '@ayunis/api-client';
import extractErrorData from '@/shared/api/extract-error-data';
import { showError } from '@/shared/lib/toast';

function isAlreadyCompleted(error: unknown): boolean {
  try {
    return extractErrorData(error).code === 'ORG_SETUP_ALREADY_COMPLETED';
  } catch {
    return false;
  }
}

/**
 * Applies the admin's memory answer and finishes the org setup. When another
 * admin finished it first, their answer stands and this one moves on.
 */
export function useCompleteOrgSetup() {
  const { t } = useTranslation('chat');
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (memoryEnabled: boolean) => {
      try {
        await onboardingControllerCompleteOrgSetup({ memoryEnabled });
      } catch (error) {
        if (!isAlreadyCompleted(error)) throw error;
      }
    },
    onError: () => {
      showError(t('newChat.onboardingWelcome.setup.errors.memory'));
    },
    // The welcome's chat picks its model from the refreshed stage.
    onSuccess: async () => {
      await Promise.all(
        [
          getModelsControllerGetAvailableLanguageModelsQueryKey(),
          getModelsControllerGetPermittedLanguageModelsQueryKey(),
          getOnboardingControllerGetOnboardingStageQueryKey(),
        ].map((queryKey) => queryClient.invalidateQueries({ queryKey })),
      );
    },
  });
}
