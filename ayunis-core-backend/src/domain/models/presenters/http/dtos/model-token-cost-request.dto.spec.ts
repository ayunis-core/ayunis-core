import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import { EmbeddingDimensions } from 'src/domain/models/domain/value-objects/embedding-dimensions.enum';
import { ModelProvider } from 'src/domain/models/domain/value-objects/model-provider.enum';
import { UpdateEmbeddingModelRequestDto } from './update-embedding-model-request.dto';
import { UpdateImageGenerationModelRequestDto } from './update-image-generation-model-request.dto';
import { UpdateLanguageModelRequestDto } from './update-language-model-request.dto';

const updateRequests = [
  {
    Dto: UpdateLanguageModelRequestDto,
    input: {
      name: 'gpt-4o',
      aliases: ['gpt-4o'],
      provider: ModelProvider.AZURE,
      displayName: 'GPT-4o',
      canStream: true,
      canUseTools: true,
      isReasoning: false,
      canVision: true,
      isArchived: false,
      contextWindowSize: 128_000,
    },
  },
  {
    Dto: UpdateEmbeddingModelRequestDto,
    input: {
      name: 'text-embedding-3-small',
      provider: ModelProvider.OPENAI,
      displayName: 'Text Embedding 3 Small',
      dimensions: EmbeddingDimensions.DIMENSION_1536,
      isArchived: false,
    },
  },
  {
    Dto: UpdateImageGenerationModelRequestDto,
    input: {
      name: 'gpt-image-1',
      provider: ModelProvider.AZURE,
      displayName: 'GPT Image 1',
      isArchived: false,
    },
  },
].map((request) => [request.Dto.name, request] as const);

describe('catalog model token cost request validation', () => {
  it.each(updateRequests)(
    '%s keeps null costs so the update clears the price',
    async (_name, { Dto, input }) => {
      const dto = plainToInstance(Dto, {
        ...input,
        inputTokenCost: null,
        outputTokenCost: null,
      });

      await expect(validate(dto)).resolves.toHaveLength(0);
      expect(dto).toMatchObject({
        inputTokenCost: null,
        outputTokenCost: null,
      });
    },
  );

  it.each(updateRequests)(
    '%s rejects clearing only one of the two costs',
    async (_name, { Dto, input }) => {
      const dto = plainToInstance(Dto, {
        ...input,
        inputTokenCost: null,
        outputTokenCost: 15,
      });

      const errors = await validate(dto);

      expect(errors.map(({ property }) => property)).toContain(
        'inputTokenCost',
      );
    },
  );

  it.each(updateRequests)(
    '%s rejects clearing one cost while omitting the other',
    async (_name, { Dto, input }) => {
      const dto = plainToInstance(Dto, { ...input, inputTokenCost: null });

      const errors = await validate(dto);

      expect(errors.map(({ property }) => property)).toEqual(
        expect.arrayContaining(['inputTokenCost', 'outputTokenCost']),
      );
    },
  );
});
