import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { openai } from '@ayunis/provider-openai';
import type { ModelProvider } from '@ayunis/inference';
import { ThinkingTagInferenceProviderFactory } from 'src/domain/models/infrastructure/adapters/runtime/thinking-tag-inference-provider.factory';
import type { Model } from 'src/domain/models/domain/model.entity';
import { PROVIDER_SDK_MAX_RETRIES } from 'src/domain/models/infrastructure/adapters/runtime/inference-config';

@Injectable()
export class StackitInferenceProviderFactory extends ThinkingTagInferenceProviderFactory {
  constructor(private readonly configService: ConfigService) {
    super();
  }

  protected createProvider(model: Model): ModelProvider {
    return openai({
      apiKey: this.configService.get<string>('models.stackit.apiKey') ?? '',
      baseUrl: this.configService.get<string>('models.stackit.baseURL'),
      model: model.name,
      maxRetries: PROVIDER_SDK_MAX_RETRIES,
    });
  }
}
