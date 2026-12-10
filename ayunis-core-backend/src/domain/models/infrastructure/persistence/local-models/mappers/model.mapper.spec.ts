import { createLoggerMock } from 'src/common/testing/logger.mock';
import { ModelMapper } from './model.mapper';
import type { EmbeddingModelRecord } from 'src/domain/models/infrastructure/persistence/local-models/schema/model.record';
import {
  ImageGenerationModelRecord,
  LanguageModelRecord,
  OcrModelRecord,
} from 'src/domain/models/infrastructure/persistence/local-models/schema/model.record';
import { ImageGenerationModel } from 'src/domain/models/domain/models/image-generation.model';
import { OcrModel } from 'src/domain/models/domain/models/ocr.model';
import { LanguageModel } from 'src/domain/models/domain/models/language.model';
import { EmbeddingModel } from 'src/domain/models/domain/models/embedding.model';
import { EmbeddingDimensions } from 'src/domain/models/domain/value-objects/embedding-dimensions.enum';
import { ModelProvider } from 'src/domain/models/domain/value-objects/model-provider.enum';
import { ModelTier } from 'src/domain/models/domain/value-objects/model-tier.enum';
import type { UUID } from 'crypto';

describe('ModelMapper', () => {
  let mapper: ModelMapper;
  let warnSpy: jest.SpyInstance;

  const mockId = '123e4567-e89b-12d3-a456-426614174000' as UUID;

  beforeEach(() => {
    mapper = new ModelMapper();
    warnSpy = createLoggerMock().warn;
  });

  afterEach(() => {
    jest.restoreAllMocks();
  });

  const buildLanguageRecord = (
    tier: string | null | undefined,
    hasProviderFault = false,
  ): LanguageModelRecord => {
    const record = new LanguageModelRecord();
    record.id = mockId;
    record.name = 'gpt-4';
    record.provider = ModelProvider.OPENAI;
    record.displayName = 'GPT-4';
    record.canStream = true;
    record.canUseTools = true;
    record.isReasoning = false;
    record.canVision = false;
    record.contextWindowSize = 200_000;
    record.isArchived = false;
    record.hasProviderFault = hasProviderFault;
    record.createdAt = new Date('2025-01-01T00:00:00Z');
    record.updatedAt = new Date('2025-01-02T00:00:00Z');
    record.tier = tier ?? null;
    record.aliases = ['gpt-4'];
    return record;
  };

  const buildLanguageDomain = (
    tier?: ModelTier,
    description?: string,
    hasProviderFault = false,
    contextWindowSize = 200_000,
  ): LanguageModel => {
    return new LanguageModel({
      id: mockId,
      name: 'gpt-4',
      aliases: ['gpt-4'],
      provider: ModelProvider.OPENAI,
      displayName: 'GPT-4',
      canStream: true,
      canUseTools: true,
      isReasoning: false,
      canVision: false,
      isArchived: false,
      createdAt: new Date('2025-01-01T00:00:00Z'),
      updatedAt: new Date('2025-01-02T00:00:00Z'),
      tier,
      description,
      hasProviderFault,
      contextWindowSize,
    });
  };

  describe('toDomain (language model)', () => {
    it('reads a valid tier value from the record', () => {
      const record = buildLanguageRecord(ModelTier.HIGH);

      const domain = mapper.toDomain(record);

      expect(domain).toBeInstanceOf(LanguageModel);
      expect((domain as LanguageModel).tier).toBe(ModelTier.HIGH);
      expect(warnSpy).not.toHaveBeenCalled();
    });

    it('warns and falls back to undefined for an unknown tier value', () => {
      const record = buildLanguageRecord('platinum');

      const domain = mapper.toDomain(record);

      expect((domain as LanguageModel).tier).toBeUndefined();
      expect(warnSpy).toHaveBeenCalledTimes(1);
      expect(warnSpy).toHaveBeenCalledWith(
        expect.objectContaining({
          value: 'platinum',
          modelId: mockId,
          modelName: 'gpt-4',
        }),
        'Encountered unknown model tier value, ignoring',
      );
    });

    it('returns undefined tier for a null record value without warning', () => {
      const record = buildLanguageRecord(null);

      const domain = mapper.toDomain(record);

      expect((domain as LanguageModel).tier).toBeUndefined();
      expect(warnSpy).not.toHaveBeenCalled();
    });

    it('reads the provider fault status from the record', () => {
      const record = buildLanguageRecord(null, true);

      const domain = mapper.toDomain(record);

      expect((domain as LanguageModel).hasProviderFault).toBe(true);
    });
  });

  describe('toRecord (language model)', () => {
    it('writes the tier onto the record', () => {
      const domain = buildLanguageDomain(ModelTier.LOW);

      const record = mapper.toRecord(domain);

      expect(record).toBeInstanceOf(LanguageModelRecord);
      expect((record as LanguageModelRecord).tier).toBe(ModelTier.LOW);
    });

    it('writes null onto the record when the domain tier is undefined', () => {
      const domain = buildLanguageDomain();

      const record = mapper.toRecord(domain);

      expect((record as LanguageModelRecord).tier).toBeNull();
    });

    it('writes the provider fault status onto the record', () => {
      const domain = buildLanguageDomain(undefined, undefined, true);

      const record = mapper.toRecord(domain);

      expect((record as LanguageModelRecord).hasProviderFault).toBe(true);
    });
  });

  describe('token costs', () => {
    const unpricedModels = [
      buildLanguageDomain(),
      new EmbeddingModel({
        id: mockId,
        name: 'text-embedding-3-small',
        provider: ModelProvider.OPENAI,
        displayName: 'Text Embedding 3 Small',
        isArchived: false,
        dimensions: EmbeddingDimensions.DIMENSION_1536,
      }),
      new ImageGenerationModel({
        id: mockId,
        name: 'gpt-image-1',
        provider: ModelProvider.AZURE,
        displayName: 'GPT Image 1',
        isArchived: false,
      }),
    ];

    it.each(unpricedModels.map((model) => [model.type, model]))(
      'writes null costs for an unpriced %s model so saving clears a stored price',
      (_type, model) => {
        const record = mapper.toRecord(model) as
          | LanguageModelRecord
          | EmbeddingModelRecord
          | ImageGenerationModelRecord;

        expect(record.inputTokenCost).toBeNull();
        expect(record.outputTokenCost).toBeNull();
      },
    );
  });

  describe('image-generation model mapping', () => {
    it('maps an image-generation record to the domain model and back', () => {
      const record = new ImageGenerationModelRecord();
      record.id = mockId;
      record.name = 'gpt-image-1';
      record.provider = ModelProvider.AZURE;
      record.displayName = 'GPT Image 1';
      record.isArchived = false;
      record.createdAt = new Date('2025-01-01T00:00:00Z');
      record.updatedAt = new Date('2025-01-02T00:00:00Z');

      const domain = mapper.toDomain(record);
      expect(domain).toBeInstanceOf(ImageGenerationModel);
      expect((domain as ImageGenerationModel).type).toBe('image-generation');

      const roundTripped = mapper.toRecord(
        domain,
      ) as ImageGenerationModelRecord;
      expect(roundTripped).toBeInstanceOf(ImageGenerationModelRecord);
      expect(roundTripped.provider).toBe(ModelProvider.AZURE);
      expect(roundTripped.name).toBe('gpt-image-1');
    });
  });

  describe('OCR model mapping', () => {
    it('maps an OCR record to an OCR model and back to an OCR record', () => {
      const record = new OcrModelRecord();
      record.id = mockId;
      record.name = 'mistral-ocr-latest';
      record.provider = ModelProvider.MISTRAL;
      record.displayName = 'Mistral OCR';
      record.isArchived = true;
      record.createdAt = new Date('2025-01-01T00:00:00Z');
      record.updatedAt = new Date('2025-01-02T00:00:00Z');

      const domain = mapper.toDomain(record);
      expect(domain).toBeInstanceOf(OcrModel);
      expect(domain).toMatchObject({
        type: 'ocr',
        name: 'mistral-ocr-latest',
        provider: ModelProvider.MISTRAL,
        isArchived: true,
      });

      const roundTripped = mapper.toRecord(domain);
      expect(roundTripped).toBeInstanceOf(OcrModelRecord);
      expect(roundTripped).toMatchObject({
        id: mockId,
        name: 'mistral-ocr-latest',
        displayName: 'Mistral OCR',
        isArchived: true,
      });
    });
  });

  describe('round-trip', () => {
    it('preserves a set tier through toRecord -> toDomain', () => {
      const original = buildLanguageDomain(ModelTier.MEDIUM);

      const record = mapper.toRecord(original) as LanguageModelRecord;
      const roundTripped = mapper.toDomain(record) as LanguageModel;

      expect(roundTripped.tier).toBe(ModelTier.MEDIUM);
      expect(warnSpy).not.toHaveBeenCalled();
    });

    it('preserves an undefined tier through toRecord -> toDomain', () => {
      const original = buildLanguageDomain();

      const record = mapper.toRecord(original) as LanguageModelRecord;
      const roundTripped = mapper.toDomain(record) as LanguageModel;

      expect(roundTripped.tier).toBeUndefined();
      expect(warnSpy).not.toHaveBeenCalled();
    });

    it('preserves a context window size through toRecord -> toDomain', () => {
      const original = buildLanguageDomain(
        undefined,
        undefined,
        false,
        128_000,
      );

      const record = mapper.toRecord(original) as LanguageModelRecord;
      expect(record).toHaveProperty('contextWindowSize', 128_000);

      const roundTripped = mapper.toDomain(record) as LanguageModel;
      expect(roundTripped).toHaveProperty('contextWindowSize', 128_000);
    });

    it('preserves a set description through toRecord -> toDomain', () => {
      const original = buildLanguageDomain(
        undefined,
        'Geeignet für komplexe Aufgaben.',
      );

      const record = mapper.toRecord(original) as LanguageModelRecord;
      expect(record.description).toBe('Geeignet für komplexe Aufgaben.');

      const roundTripped = mapper.toDomain(record) as LanguageModel;
      expect(roundTripped.description).toBe('Geeignet für komplexe Aufgaben.');
    });

    it('maps an unset description to null on the record and undefined on the domain', () => {
      const original = buildLanguageDomain();

      const record = mapper.toRecord(original) as LanguageModelRecord;
      expect(record.description).toBeNull();

      const roundTripped = mapper.toDomain(record) as LanguageModel;
      expect(roundTripped.description).toBeUndefined();
    });
  });
});
