import {
  useSuperAdminPermittedModelsControllerGetAvailableLanguageModels,
  useSuperAdminPermittedModelsControllerGetAvailableEmbeddingModels,
  useSuperAdminPermittedModelsControllerGetAvailableImageGenerationModels,
  useSuperAdminPermittedModelsControllerGetAvailableOcrModels,
} from '@ayunis/api-client';
import type { ModelWithConfigResponseDto } from '@ayunis/api-client';

export function useSuperAdminModels(orgId: string) {
  const {
    data: languageData,
    isLoading: isLoadingLanguage,
    isError: hasLanguageError,
  } = useSuperAdminPermittedModelsControllerGetAvailableLanguageModels(orgId);
  const {
    data: embeddingData,
    isLoading: isLoadingEmbedding,
    isError: hasEmbeddingError,
  } = useSuperAdminPermittedModelsControllerGetAvailableEmbeddingModels(orgId);
  const {
    data: imageGenData,
    isLoading: isLoadingImageGen,
    isError: hasImageGenerationError,
  } = useSuperAdminPermittedModelsControllerGetAvailableImageGenerationModels(
    orgId,
  );

  const {
    data: ocrData,
    isLoading: isLoadingOcr,
    isError: hasOcrError,
  } = useSuperAdminPermittedModelsControllerGetAvailableOcrModels(orgId);

  const languageModels: ModelWithConfigResponseDto[] = languageData ?? [];
  const embeddingModels: ModelWithConfigResponseDto[] = embeddingData ?? [];
  const imageGenerationModels: ModelWithConfigResponseDto[] =
    imageGenData ?? [];
  const ocrModels: ModelWithConfigResponseDto[] = ocrData ?? [];

  const isLoading =
    isLoadingLanguage ||
    isLoadingEmbedding ||
    isLoadingImageGen ||
    isLoadingOcr;
  const hasAnyError =
    hasLanguageError ||
    hasEmbeddingError ||
    hasImageGenerationError ||
    hasOcrError;
  const hasCriticalError =
    hasLanguageError &&
    hasEmbeddingError &&
    hasImageGenerationError &&
    hasOcrError;
  const hasPartialError = hasAnyError && !hasCriticalError;

  return {
    languageModels,
    embeddingModels,
    imageGenerationModels,
    ocrModels,
    isLoading,
    isError: hasAnyError,
    hasLanguageError,
    hasEmbeddingError,
    hasImageGenerationError,
    hasOcrError,
    hasPartialError,
    hasCriticalError,
  };
}
