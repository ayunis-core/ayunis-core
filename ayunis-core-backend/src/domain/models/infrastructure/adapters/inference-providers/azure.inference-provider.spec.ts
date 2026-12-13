import type { ConfigService } from '@nestjs/config';
import type { ModelProvider } from '@ayunis/inference';
import type { Model } from 'src/domain/models/domain/model.entity';
import { LanguageModel } from 'src/domain/models/domain/models/language.model';
import { ModelProvider as ModelProviderName } from 'src/domain/models/domain/value-objects/model-provider.enum';
import { AzureInferenceProviderFactory } from './azure.inference-provider';

const azureMock = jest.fn<ModelProvider, [unknown]>();

jest.mock('@ayunis/provider-openai', () => ({
  azure: (options: unknown) => azureMock(options),
}));

type CreateProvider = (model: Model) => ModelProvider;

const createModel = (name: string, isReasoning: boolean): LanguageModel =>
  new LanguageModel({
    name,
    aliases: [name],
    provider: ModelProviderName.AZURE,
    displayName: name,
    canStream: true,
    canUseTools: true,
    isReasoning,
    canVision: false,
    contextWindowSize: 128_000,
    isArchived: false,
  });

describe('AzureInferenceProviderFactory', () => {
  beforeEach(() => {
    azureMock.mockReset();
    azureMock.mockReturnValue({ name: 'azure:test', stream: jest.fn() });
  });

  const buildProvider = (model: Model): ModelProvider => {
    const configService = {
      get: jest.fn((key: string) =>
        key.endsWith('apiKey')
          ? 'azure-key'
          : 'https://example.openai.azure.com',
      ),
    } as unknown as ConfigService;
    const factory = new AzureInferenceProviderFactory(configService);
    return (
      factory as unknown as { createProvider: CreateProvider }
    ).createProvider(model);
  };

  it('uses low reasoning with streamed summaries for reasoning models and keeps SDK retries disabled', () => {
    buildProvider(createModel('gpt-6-astra', true));

    expect(azureMock).toHaveBeenCalledWith(
      expect.objectContaining({
        model: 'gpt-6-astra',
        maxRetries: 0,
        reasoningEffort: 'low',
        reasoningSummary: 'auto',
      }),
    );
  });

  it('does not enable reasoning for non-reasoning models', () => {
    buildProvider(createModel('gpt-5.4', false));

    expect(azureMock).toHaveBeenCalledWith(
      expect.objectContaining({
        model: 'gpt-5.4',
        reasoningEffort: undefined,
        reasoningSummary: undefined,
      }),
    );
  });
});
