import { Injectable, Logger } from '@nestjs/common';
import type { ModelProviderInfoEntity } from 'src/domain/models/domain/model-provider-info.entity';
import { MODEL_PROVIDER_INFOS } from 'src/domain/models/domain/model-provider-infos';
import { ModelProvider } from 'src/domain/models/domain/value-objects/model-provider.enum';
import { ModelProviderInfoNotFoundError } from 'src/domain/models/application/models.errors';

/** The config key each provider's API key or endpoint is read from. */
const MODEL_PROVIDER_CONFIG_KEYS: Readonly<Record<ModelProvider, string>> = {
  [ModelProvider.OTC]: 'models.otc.apiKey',
  [ModelProvider.OPENAI]: 'models.openai.apiKey',
  [ModelProvider.ANTHROPIC]: 'models.anthropic.apiKey',
  [ModelProvider.BEDROCK]: 'models.bedrock.awsRegion',
  [ModelProvider.MISTRAL]: 'models.mistral.apiKey',
  [ModelProvider.OLLAMA]: 'models.ollama.baseURL',
  [ModelProvider.SYNAFORCE]: 'models.synaforce.baseURL',
  [ModelProvider.AYUNIS]: 'models.ayunis.baseURL',
  [ModelProvider.AZURE]: 'models.azure.apiKey',
  [ModelProvider.GEMINI]: 'models.gemini.apiKey',
  [ModelProvider.STACKIT]: 'models.stackit.apiKey',
  [ModelProvider.SCALEWAY]: 'models.scaleway.apiKey',
};

@Injectable()
export class ModelProviderInfoRegistry {
  private readonly logger = new Logger(ModelProviderInfoRegistry.name);

  public getModelProviderInfo(
    provider: ModelProvider,
  ): ModelProviderInfoEntity {
    // The provider can come straight from a route parameter.
    if (!Object.hasOwn(MODEL_PROVIDER_INFOS, provider)) {
      this.logger.error(
        { provider },
        'Model provider info not found for provider',
      );
      throw new ModelProviderInfoNotFoundError(provider);
    }
    return MODEL_PROVIDER_INFOS[provider];
  }

  /**
   * Get the config key for looking up the API key/credentials for a provider.
   */
  public getConfigKey(provider: ModelProvider): string | undefined {
    return Object.hasOwn(MODEL_PROVIDER_CONFIG_KEYS, provider)
      ? MODEL_PROVIDER_CONFIG_KEYS[provider]
      : undefined;
  }
}
