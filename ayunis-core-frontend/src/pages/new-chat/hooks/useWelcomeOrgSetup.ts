import type { ChatOnboardingOrgSetup } from '@/shared/config/chat-config';
import {
  getModelsControllerGetAvailableLanguageModelsQueryKey,
  useModelsControllerGetAvailableLanguageModels,
} from '@/shared/api';
import { useSaveWelcomeModels } from '@/pages/new-chat/api/useSaveWelcomeModels';
import { useCompleteOrgSetup } from '@/pages/new-chat/api/useCompleteOrgSetup';

/** The admin's org setup in the welcome; undefined while it is not due. */
export function useWelcomeOrgSetup(
  due: boolean,
): ChatOnboardingOrgSetup | undefined {
  const { data: models } = useModelsControllerGetAvailableLanguageModels({
    query: {
      queryKey: getModelsControllerGetAvailableLanguageModelsQueryKey(),
      enabled: due,
    },
  });
  const saveModels = useSaveWelcomeModels();
  const complete = useCompleteOrgSetup();
  if (!due) return undefined;
  return {
    models:
      models?.map((model) => ({
        id: model.modelId,
        name: model.displayName || model.name,
        provider: model.provider,
        enabled: model.isPermitted,
        locked: model.isPermitted && model.isDefault,
      })) ?? null,
    saveModels: async (picked) => {
      await saveModels.mutateAsync({ models: models ?? [], picked });
    },
    complete: async (memoryEnabled) => {
      await complete.mutateAsync(memoryEnabled);
    },
  };
}
