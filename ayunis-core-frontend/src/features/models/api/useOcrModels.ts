import type { ModelWithConfigResponseDto } from '@ayunis/api-client';
import { useModelsControllerGetAvailableOcrModels } from '@ayunis/api-client';

export function useOcrModels() {
  const { data, isLoading, isError, error, refetch } =
    useModelsControllerGetAvailableOcrModels();

  const models: ModelWithConfigResponseDto[] = data ?? [];

  return { models, isLoading, isError, error, refetch };
}
