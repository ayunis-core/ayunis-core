import { ConfigService } from '@nestjs/config';
import { Test, type TestingModule } from '@nestjs/testing';
import {
  ModelArchivedError,
  ModelNotConfiguredError,
} from 'src/domain/models/application/models.errors';
import { ModelProviderInfoRegistry } from 'src/domain/models/application/registry/model-provider-info.registry';
import { ModelConfigurationService } from 'src/domain/models/application/services/model-configuration.service';
import { EmbeddingModel } from 'src/domain/models/domain/models/embedding.model';
import { LanguageModel } from 'src/domain/models/domain/models/language.model';
import { EmbeddingDimensions } from 'src/domain/models/domain/value-objects/embedding-dimensions.enum';
import { ModelProvider } from 'src/domain/models/domain/value-objects/model-provider.enum';
import { GetAvailableProvidersUseCase } from 'src/domain/rag/embeddings/application/use-cases/get-available-providers/get-available-providers.use-case';

const createLanguageModel = (params?: {
  provider?: ModelProvider;
  isArchived?: boolean;
}): LanguageModel =>
  new LanguageModel({
    name: 'municipal-assistant',
    aliases: ['municipal-assistant'],
    displayName: 'Municipal Assistant',
    provider: params?.provider ?? ModelProvider.OPENAI,
    canStream: true,
    isReasoning: false,
    isArchived: params?.isArchived ?? false,
    canUseTools: true,
    canVision: false,
    contextWindowSize: 128_000,
  });

describe('ModelConfigurationService', () => {
  let service: ModelConfigurationService;
  let configService: jest.Mocked<ConfigService>;
  let providerRegistry: jest.Mocked<ModelProviderInfoRegistry>;
  let embeddingsProviders: jest.Mocked<GetAvailableProvidersUseCase>;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        ModelConfigurationService,
        {
          provide: ConfigService,
          useValue: { get: jest.fn() },
        },
        {
          provide: ModelProviderInfoRegistry,
          useValue: { getConfigKey: jest.fn() },
        },
        {
          provide: GetAvailableProvidersUseCase,
          useValue: { execute: jest.fn().mockReturnValue([]) },
        },
      ],
    }).compile();

    service = module.get(ModelConfigurationService);
    configService = module.get(ConfigService);
    providerRegistry = module.get(ModelProviderInfoRegistry);
    embeddingsProviders = module.get(GetAvailableProvidersUseCase);
    providerRegistry.getConfigKey.mockReturnValue('models.openai.apiKey');
  });

  it('accepts an active model with configured provider credentials', () => {
    const model = createLanguageModel();
    configService.get.mockReturnValue('configured-provider-key');

    expect(service.isConfiguredAndActive(model)).toBe(true);
    expect(() => service.assertConfiguredAndActive(model)).not.toThrow();
  });

  it('rejects a model whose provider credentials are blank', () => {
    const model = createLanguageModel();
    configService.get.mockReturnValue('   ');

    expect(service.isConfiguredAndActive(model)).toBe(false);
    expect(() => service.assertConfiguredAndActive(model)).toThrow(
      ModelNotConfiguredError,
    );
  });

  it('rejects an archived model even when its provider is configured', () => {
    const model = createLanguageModel({ isArchived: true });
    configService.get.mockReturnValue('configured-provider-key');

    expect(service.isConfiguredAndActive(model)).toBe(false);
    expect(() => service.assertConfiguredAndActive(model)).toThrow(
      ModelArchivedError,
    );
  });

  it('rejects a model whose provider has no supported configuration mapping', () => {
    const model = createLanguageModel({ provider: ModelProvider.SCALEWAY });
    providerRegistry.getConfigKey.mockReturnValue(undefined);

    expect(service.isConfiguredAndActive(model)).toBe(false);
    expect(() => service.assertConfiguredAndActive(model)).toThrow(
      ModelNotConfiguredError,
    );
    expect(configService.get).not.toHaveBeenCalled();
  });

  describe('embedding models', () => {
    const ayunisEmbed = new EmbeddingModel({
      name: 'ayunis-embed-1',
      provider: ModelProvider.AYUNIS,
      displayName: 'Ayunis Embed',
      dimensions: EmbeddingDimensions.DIMENSION_1024,
      isArchived: false,
    });

    it('offers an embedding model only when its embeddings provider can embed, whatever the chat key says', () => {
      configService.get.mockReturnValue('https://ollama.ayunis.example');
      embeddingsProviders.execute.mockReturnValue([ModelProvider.MISTRAL]);

      expect(service.isConfiguredAndActive(ayunisEmbed)).toBe(false);
    });

    it('offers an embedding model whose embeddings provider can embed without the chat key', () => {
      configService.get.mockReturnValue(undefined);
      embeddingsProviders.execute.mockReturnValue([ModelProvider.AYUNIS]);

      expect(service.isConfiguredAndActive(ayunisEmbed)).toBe(true);
    });
  });
});
