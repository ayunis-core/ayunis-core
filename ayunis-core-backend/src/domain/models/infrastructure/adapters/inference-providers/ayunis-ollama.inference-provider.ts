import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { ollama } from '@ayunis/provider-ollama';
import type { ModelProvider } from '@ayunis/inference';
import { ThinkingTagInferenceProviderFactory } from 'src/domain/models/infrastructure/adapters/runtime/thinking-tag-inference-provider.factory';
import type { Model } from 'src/domain/models/domain/model.entity';
import { PROVIDER_SDK_MAX_RETRIES } from 'src/domain/models/infrastructure/adapters/runtime/inference-config';

@Injectable()
export class AyunisOllamaInferenceProviderFactory extends ThinkingTagInferenceProviderFactory {
  constructor(private readonly configService: ConfigService) {
    super();
  }

  protected createProvider(model: Model): ModelProvider {
    return ollama({
      baseUrl: this.configService.get<string>('models.ayunis.baseURL') ?? '',
      model: model.name,
      headers: {
        Authorization: `Bearer ${this.configService.get<string>('models.ayunis.authToken') ?? ''}`,
      },
      maxRetries: PROVIDER_SDK_MAX_RETRIES,
    });
  }
}
