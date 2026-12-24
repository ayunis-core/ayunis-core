import {
  getModelsControllerGetAvailableLanguageModelsQueryKey,
  useModelsControllerGetAvailableLanguageModels,
} from '@ayunis/api-client';
import { useSaveWelcomeModels } from '@/pages/new-chat/api/useSaveWelcomeModels';
import { useCompleteOrgSetup } from '@/pages/new-chat/api/useCompleteOrgSetup';
import type { NewChatOrgSetup } from '@/pages/new-chat/model/new-chat-onboarding';

/** The admin's org setup in the welcome; undefined while it is not due. */
export function useWelcomeOrgSetup(due: boolean): NewChatOrgSetup | undefined {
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
