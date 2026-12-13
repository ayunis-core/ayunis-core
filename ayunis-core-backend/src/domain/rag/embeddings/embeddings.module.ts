import { Module } from '@nestjs/common';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { OpenAIEmbeddingsHandler } from './infrastructure/handler/openai-embeddings.handler';
import { EmbeddingsHandlerRegistry } from 'src/domain/rag/embeddings/application/services/embeddings-handler.registry';
import { EmbeddingsProvider } from './domain/embeddings-provider.enum';
import { EmbedTextUseCase } from './application/use-cases/embed-text/embed-text.use-case';
import { GetAvailableProvidersUseCase } from './application/use-cases/get-available-providers/get-available-providers.use-case';
import { AssertEmbeddingsProviderAvailableUseCase } from './application/use-cases/assert-embeddings-provider-available/assert-embeddings-provider-available.use-case';
import { MistralEmbeddingsHandler } from './infrastructure/handler/mistral-embeddings.handler';
import { AyunisEmbeddingsHandler } from './infrastructure/handler/ayunis-embeddings.handler';
import { OllamaEmbeddingsHandler } from './infrastructure/handler/ollama-embeddings.handler';
import { EmbeddingsThrottleService } from './application/services/embeddings-throttle.service';
import { MockEmbeddingsHandler } from './infrastructure/handler/mock-embeddings.handler';

@Module({
  imports: [ConfigModule],
  providers: [
    {
      provide: EmbeddingsHandlerRegistry,
      useFactory: (
        openaiHandler: OpenAIEmbeddingsHandler,
        mistralHandler: MistralEmbeddingsHandler,
        ayunisHandler: AyunisEmbeddingsHandler,
        ollamaHandler: OllamaEmbeddingsHandler,
        mockHandler: MockEmbeddingsHandler,
        configService: ConfigService,
      ) => {
        const registry = new EmbeddingsHandlerRegistry(configService);
        registry.registerHandler(EmbeddingsProvider.OPENAI, openaiHandler);
        registry.registerHandler(EmbeddingsProvider.MISTRAL, mistralHandler);
        registry.registerHandler(EmbeddingsProvider.AYUNIS, ayunisHandler);
        registry.registerHandler(EmbeddingsProvider.OLLAMA, ollamaHandler);
        registry.registerMockHandler(mockHandler);
        return registry;
      },
      inject: [
        OpenAIEmbeddingsHandler,
        MistralEmbeddingsHandler,
        AyunisEmbeddingsHandler,
        OllamaEmbeddingsHandler,
        MockEmbeddingsHandler,
        ConfigService,
      ],
    },
    MistralEmbeddingsHandler,
    OpenAIEmbeddingsHandler,
    AyunisEmbeddingsHandler,
    OllamaEmbeddingsHandler,
    MockEmbeddingsHandler,
    EmbeddingsThrottleService,
    // Use Cases
    EmbedTextUseCase,
    GetAvailableProvidersUseCase,
    AssertEmbeddingsProviderAvailableUseCase,
  ],
  exports: [
    EmbedTextUseCase,
    GetAvailableProvidersUseCase,
    AssertEmbeddingsProviderAvailableUseCase,
  ],
})
export class EmbeddingsModule {}
