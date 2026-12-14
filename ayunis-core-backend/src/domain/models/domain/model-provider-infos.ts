import type { ModelProviderInfoEntity } from './model-provider-info.entity';
import { ModelProvider } from './value-objects/model-provider.enum';
import { ModelProviderLocation } from './value-objects/model-provider-locations.enum';

export const MODEL_PROVIDER_INFOS: Readonly<
  Record<ModelProvider, ModelProviderInfoEntity>
> = {
  [ModelProvider.OTC]: {
    provider: ModelProvider.OTC,
    displayName: 'Open Telekom Cloud',
    hostedIn: ModelProviderLocation.DE,
  },
  [ModelProvider.OPENAI]: {
    provider: ModelProvider.OPENAI,
    displayName: 'OpenAI',
    hostedIn: ModelProviderLocation.US,
  },
  [ModelProvider.ANTHROPIC]: {
    provider: ModelProvider.ANTHROPIC,
    displayName: 'Anthropic',
    hostedIn: ModelProviderLocation.US,
  },
  [ModelProvider.BEDROCK]: {
    provider: ModelProvider.BEDROCK,
    displayName: 'AWS Bedrock',
    hostedIn: ModelProviderLocation.EU,
  },
  [ModelProvider.MISTRAL]: {
    provider: ModelProvider.MISTRAL,
    displayName: 'Mistral',
    hostedIn: ModelProviderLocation.EU,
  },
  [ModelProvider.OLLAMA]: {
    provider: ModelProvider.OLLAMA,
    displayName: 'Ollama',
    hostedIn: ModelProviderLocation.SELF_HOSTED,
  },
  [ModelProvider.SYNAFORCE]: {
    provider: ModelProvider.SYNAFORCE,
    displayName: 'Ayunis Sovereign Cloud',
    hostedIn: ModelProviderLocation.AYUNIS,
  },
  [ModelProvider.AYUNIS]: {
    provider: ModelProvider.AYUNIS,
    displayName: 'Ayunis',
    hostedIn: ModelProviderLocation.AYUNIS,
  },
  [ModelProvider.AZURE]: {
    provider: ModelProvider.AZURE,
    displayName: 'MS Azure',
    hostedIn: ModelProviderLocation.EU,
  },
  [ModelProvider.GEMINI]: {
    provider: ModelProvider.GEMINI,
    displayName: 'Google Gemini',
    hostedIn: ModelProviderLocation.US,
  },
  [ModelProvider.STACKIT]: {
    provider: ModelProvider.STACKIT,
    displayName: 'Stackit',
    hostedIn: ModelProviderLocation.DE,
  },
  [ModelProvider.SCALEWAY]: {
    provider: ModelProvider.SCALEWAY,
    displayName: 'Scaleway',
    hostedIn: ModelProviderLocation.EU,
  },
};
