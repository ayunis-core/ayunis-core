import { CatalogModelResponseDtoMapper } from './catalog-model-response-dto.mapper';
import { ImageGenerationModel } from 'src/domain/models/domain/models/image-generation.model';
import { LanguageModel } from 'src/domain/models/domain/models/language.model';
import { OcrModel } from 'src/domain/models/domain/models/ocr.model';
import { ModelProvider } from 'src/domain/models/domain/value-objects/model-provider.enum';
import { ModelType } from 'src/domain/models/domain/value-objects/model-type.enum';

describe('CatalogModelResponseDtoMapper', () => {
  const mapper = new CatalogModelResponseDtoMapper();

  it('maps the provider fault status for language catalog models', () => {
    const model = new LanguageModel({
      id: '123e4567-e89b-12d3-a456-426614174333',
      name: 'gpt-4o',
      aliases: ['gpt-4o'],
      provider: ModelProvider.AZURE,
      displayName: 'GPT-4o',
      canStream: true,
      canUseTools: true,
      isReasoning: false,
      canVision: true,
      contextWindowSize: 128_000,
      isArchived: false,
      hasProviderFault: true,
    });

    const dto = mapper.toLanguageModelDto(model);

    expect(dto.hasProviderFault).toBe(true);
  });

  it('maps the context window size for language catalog models', () => {
    const model = new LanguageModel({
      id: '123e4567-e89b-12d3-a456-426614174333',
      name: 'gpt-4o',
      aliases: ['gpt-4o'],
      provider: ModelProvider.AZURE,
      displayName: 'GPT-4o',
      canStream: true,
      canUseTools: true,
      isReasoning: false,
      canVision: true,
      contextWindowSize: 128_000,
      isArchived: false,
    });

    const dto = mapper.toLanguageModelDto(model);

    expect(dto).toHaveProperty('contextWindowSize', 128_000);
  });

  it('maps image-generation catalog models to DTOs', () => {
    const model = new ImageGenerationModel({
      id: '123e4567-e89b-12d3-a456-426614174000',
      name: 'gpt-image-1',
      provider: ModelProvider.AZURE,
      displayName: 'GPT Image 1',
      isArchived: false,
      createdAt: new Date('2025-01-01T00:00:00Z'),
      updatedAt: new Date('2025-01-02T00:00:00Z'),
    });

    const dto = mapper.toDto(model);

    expect(dto).toMatchObject({
      id: model.id,
      name: 'gpt-image-1',
      provider: ModelProvider.AZURE,
      displayName: 'GPT Image 1',
      type: ModelType.IMAGE_GENERATION,
      isArchived: false,
      createdAt: model.createdAt,
      updatedAt: model.updatedAt,
    });
  });

  it('maps OCR catalog models to DTOs of type ocr', () => {
    const model = new OcrModel({
      id: '123e4567-e89b-12d3-a456-426614174000',
      name: 'mistral-ocr-latest',
      provider: ModelProvider.MISTRAL,
      displayName: 'Mistral OCR',
      isArchived: false,
    });

    expect(mapper.toDto(model)).toEqual({
      id: model.id,
      name: 'mistral-ocr-latest',
      provider: ModelProvider.MISTRAL,
      displayName: 'Mistral OCR',
      type: ModelType.OCR,
      isArchived: false,
      createdAt: model.createdAt,
      updatedAt: model.updatedAt,
    });
  });
});
