import type {
  CreateEmbeddingModelRequestDtoDimensions,
  CreateEmbeddingModelRequestDtoProvider,
  CreateImageGenerationModelRequestDtoProvider,
  CreateLanguageModelRequestDtoProvider,
  CreateLanguageModelRequestDtoTier,
  CreateOcrModelRequestDtoProvider,
} from '@ayunis/api-client';

export interface ModelPricingFormData {
  inputTokenCost?: number;
  outputTokenCost?: number;
}

export interface AliasFormValue {
  value: string;
}

export interface LanguageModelFormData extends ModelPricingFormData {
  name: string;
  aliases: AliasFormValue[];
  provider: CreateLanguageModelRequestDtoProvider;
  displayName: string;
  canStream: boolean;
  canUseTools: boolean;
  canVision: boolean;
  contextWindowSize?: number;
  isReasoning: boolean;
  isArchived: boolean;
  hasProviderFault: boolean;
  tier?: CreateLanguageModelRequestDtoTier;
  description?: string;
}

export interface EmbeddingModelFormData extends ModelPricingFormData {
  name: string;
  provider: CreateEmbeddingModelRequestDtoProvider;
  displayName: string;
  dimensions: CreateEmbeddingModelRequestDtoDimensions;
  isArchived: boolean;
}

export interface ImageGenerationModelFormData extends ModelPricingFormData {
  name: string;
  provider: CreateImageGenerationModelRequestDtoProvider;
  displayName: string;
  isArchived: boolean;
}

export interface OcrModelFormData {
  name: string;
  provider: CreateOcrModelRequestDtoProvider;
  displayName: string;
  isArchived: boolean;
}
