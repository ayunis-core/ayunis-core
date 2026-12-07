import { OpenAIModelMapper } from './openai-model.mapper';
import { LanguageModel } from 'src/domain/models/domain/models/language.model';
import { ModelProvider } from 'src/domain/models/domain/value-objects/model-provider.enum';

describe('OpenAIModelMapper', () => {
  const mapper = new OpenAIModelMapper();

  const buildModel = (
    overrides?: Partial<ConstructorParameters<typeof LanguageModel>[0]>,
  ): LanguageModel =>
    new LanguageModel({
      name: 'gpt-4o-2024-11-20',
      aliases: ['gpt-4o'],
      provider: ModelProvider.OPENAI,
      displayName: 'GPT-4o',
      canStream: true,
      canUseTools: true,
      isReasoning: false,
      canVision: false,
      contextWindowSize: 128_000,
      isArchived: false,
      ...overrides,
    });

  describe('toModelObjects', () => {
    it('lists every alias, not the provider name, as its own model id', () => {
      const createdAt = new Date('2025-06-01T12:00:00.500Z');
      const result = mapper.toModelObjects(
        buildModel({ createdAt, aliases: ['gpt-4o', 'gpt'] }),
      );

      const entry = {
        object: 'model',
        created: Math.floor(createdAt.getTime() / 1000),
        owned_by: ModelProvider.OPENAI,
      };
      expect(result).toEqual([
        { id: 'gpt-4o', ...entry },
        { id: 'gpt', ...entry },
      ]);
    });
  });

  describe('toListResponse', () => {
    it('wraps mapped models in an OpenAI list envelope', () => {
      const result = mapper.toListResponse([
        buildModel(),
        buildModel({
          name: 'claude-sonnet-4-5',
          aliases: ['claude-sonnet'],
          provider: ModelProvider.ANTHROPIC,
        }),
      ]);

      expect(result.object).toBe('list');
      expect(result.data.map((m) => m.id)).toEqual(['gpt-4o', 'claude-sonnet']);
      expect(result.data.every((m) => m.object === 'model')).toBe(true);
    });

    it('returns an empty data array for no models', () => {
      expect(mapper.toListResponse([])).toEqual({ object: 'list', data: [] });
    });
  });
});
