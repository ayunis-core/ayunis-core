import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import {
  getModelModeDefaultsControllerGetDefaultSelectionQueryKey,
  getModelModesControllerGetModelModesQueryKey,
  getModelsControllerGetAvailableLanguageModelsQueryKey,
  getModelsControllerGetPermittedLanguageModelsQueryKey,
  getOnboardingControllerGetOnboardingStageQueryKey,
  modelsControllerCreatePermittedModel,
  modelsControllerDeletePermittedModel,
} from '@ayunis/api-client';
import type { ModelWithConfigResponseDto } from '@ayunis/api-client/schemas';
import extractErrorData from '@/shared/api/extract-error-data';
import { showError } from '@/shared/lib/toast';
import { welcomeModelChanges } from '@/pages/new-chat/lib/welcome-model-changes';

interface SaveWelcomeModelsParams {
  readonly models: readonly ModelWithConfigResponseDto[];
  readonly picked: readonly string[];
}

const ERROR_KEYS: Record<string, string> = {
  CANNOT_DELETE_DEFAULT_MODEL:
    'newChat.onboardingWelcome.setup.errors.defaultModel',
};

/**
 * Makes exactly the picked models available. New ones are permitted before
 * others are removed, so the organization never runs out of models.
 */
export function useSaveWelcomeModels() {
  const { t } = useTranslation('chat');
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({ models, picked }: SaveWelcomeModelsParams) => {
      const { enable, disable } = welcomeModelChanges(models, picked);
      await Promise.all(
        enable.map((modelId) =>
          modelsControllerCreatePermittedModel({ modelId }),
        ),
      );
      await Promise.all(
        disable.map((id) => modelsControllerDeletePermittedModel(id)),
      );
    },
    onError: (error) => {
      try {
        const { code } = extractErrorData(error);
        showError(
          t(
            ERROR_KEYS[code] ?? 'newChat.onboardingWelcome.setup.errors.models',
          ),
        );
      } catch {
        showError(t('newChat.onboardingWelcome.setup.errors.models'));
      }
    },
    onSettled: async () => {
      await Promise.all(
        [
          getModelsControllerGetAvailableLanguageModelsQueryKey(),
          getModelsControllerGetPermittedLanguageModelsQueryKey(),
          getModelModeDefaultsControllerGetDefaultSelectionQueryKey(),
          getModelModesControllerGetModelModesQueryKey(),
          getOnboardingControllerGetOnboardingStageQueryKey(),
        ].map((queryKey) => queryClient.invalidateQueries({ queryKey })),
      );
    },
  });
}
