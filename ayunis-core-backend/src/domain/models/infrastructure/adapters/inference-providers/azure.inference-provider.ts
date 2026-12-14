import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { azure } from '@ayunis/provider-openai';
import type { ModelProvider } from '@ayunis/inference';
import { RuntimeInferenceProviderFactory } from 'src/domain/models/infrastructure/adapters/runtime/runtime-inference-provider.factory';
import type { Model } from 'src/domain/models/domain/model.entity';
import { LanguageModel } from 'src/domain/models/domain/models/language.model';
import { PROVIDER_SDK_MAX_RETRIES } from 'src/domain/models/infrastructure/adapters/runtime/inference-config';

@Injectable()
export class AzureInferenceProviderFactory extends RuntimeInferenceProviderFactory {
  constructor(private readonly configService: ConfigService) {
    super();
  }

  protected createProvider(model: Model): ModelProvider {
    const isReasoning = model instanceof LanguageModel && model.isReasoning;
    return azure({
      apiKey: this.configService.get<string>('models.azure.apiKey') ?? '',
      endpoint: this.configService.get<string>('models.azure.endpoint') ?? '',
      model: model.name,
      reasoningEffort: isReasoning ? 'low' : undefined,
      reasoningSummary: isReasoning ? 'auto' : undefined,
      maxRetries: PROVIDER_SDK_MAX_RETRIES,
    });
  }
}
