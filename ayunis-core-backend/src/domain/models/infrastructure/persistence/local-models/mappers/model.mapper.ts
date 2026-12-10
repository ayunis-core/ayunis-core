import { Injectable, Logger } from '@nestjs/common';
import { Model } from 'src/domain/models/domain/model.entity';
import { LanguageModel } from 'src/domain/models/domain/models/language.model';
import { EmbeddingModel } from 'src/domain/models/domain/models/embedding.model';
import { ImageGenerationModel } from 'src/domain/models/domain/models/image-generation.model';
import { OcrModel } from 'src/domain/models/domain/models/ocr.model';
import { ModelTier } from 'src/domain/models/domain/value-objects/model-tier.enum';
import {
  ModelRecord,
  LanguageModelRecord,
  EmbeddingModelRecord,
  ImageGenerationModelRecord,
  OcrModelRecord,
} from 'src/domain/models/infrastructure/persistence/local-models/schema/model.record';

@Injectable()
export class ModelMapper {
  private readonly logger = new Logger(ModelMapper.name);

  private parseTier(
    value: string | null | undefined,
    rowId: string,
    rowName: string,
  ): ModelTier | undefined {
    if (value === null || value === undefined) {
      return undefined;
    }
    const allowed = Object.values(ModelTier) as string[];
    if (allowed.includes(value)) {
      return value as ModelTier;
    }
    this.logger.warn(
      {
        value,
        modelId: rowId,
        modelName: rowName,
      },
      'Encountered unknown model tier value, ignoring',
    );
    return undefined;
  }

  private toLanguageDomain(record: LanguageModelRecord): LanguageModel {
    return new LanguageModel({
      id: record.id,
      name: record.name,
      aliases: record.aliases,
      provider: record.provider,
      displayName: record.displayName,
      canStream: record.canStream,
      canUseTools: record.canUseTools,
      isReasoning: record.isReasoning,
      canVision: record.canVision,
      contextWindowSize: record.contextWindowSize,
      isArchived: record.isArchived,
      hasProviderFault: record.hasProviderFault,
      createdAt: record.createdAt,
      updatedAt: record.updatedAt,
      inputTokenCost: record.inputTokenCost ?? undefined,
      outputTokenCost: record.outputTokenCost ?? undefined,
      tier: this.parseTier(record.tier, record.id, record.name),
      description: record.description ?? undefined,
    });
  }

  toDomain(record: ModelRecord): Model {
    if (record instanceof LanguageModelRecord) {
      return this.toLanguageDomain(record);
    }

    if (record instanceof EmbeddingModelRecord) {
      return new EmbeddingModel({
        id: record.id,
        name: record.name,
        provider: record.provider,
        displayName: record.displayName,
        dimensions: record.dimensions,
        isArchived: record.isArchived,
        createdAt: record.createdAt,
        updatedAt: record.updatedAt,
        inputTokenCost: record.inputTokenCost ?? undefined,
        outputTokenCost: record.outputTokenCost ?? undefined,
      });
    }

    if (record instanceof ImageGenerationModelRecord) {
      return new ImageGenerationModel({
        id: record.id,
        name: record.name,
        provider: record.provider,
        displayName: record.displayName,
        isArchived: record.isArchived,
        createdAt: record.createdAt,
        updatedAt: record.updatedAt,
        inputTokenCost: record.inputTokenCost ?? undefined,
        outputTokenCost: record.outputTokenCost ?? undefined,
      });
    }

    if (record instanceof OcrModelRecord) {
      return new OcrModel({
        id: record.id,
        name: record.name,
        provider: record.provider,
        displayName: record.displayName,
        isArchived: record.isArchived,
        createdAt: record.createdAt,
        updatedAt: record.updatedAt,
      });
    }

    throw new Error(`Unknown model record type: ${record.constructor.name}`);
  }

  private toLanguageRecord(domain: LanguageModel): LanguageModelRecord {
    const record = new LanguageModelRecord();
    record.id = domain.id;
    record.name = domain.name;
    record.aliases = domain.aliases;
    record.provider = domain.provider;
    record.displayName = domain.displayName;
    record.canStream = domain.canStream;
    record.canUseTools = domain.canUseTools;
    record.isReasoning = domain.isReasoning;
    record.canVision = domain.canVision;
    record.contextWindowSize = domain.contextWindowSize;
    record.hasProviderFault = domain.hasProviderFault;
    record.isArchived = domain.isArchived;
    record.createdAt = domain.createdAt;
    record.updatedAt = domain.updatedAt;
    record.inputTokenCost = domain.inputTokenCost ?? null;
    record.outputTokenCost = domain.outputTokenCost ?? null;
    record.tier = domain.tier ?? null;
    record.description = domain.description ?? null;
    return record;
  }

  toRecord(domain: Model): ModelRecord {
    if (domain instanceof LanguageModel) {
      return this.toLanguageRecord(domain);
    }

    if (domain instanceof EmbeddingModel) {
      const record = new EmbeddingModelRecord();
      record.id = domain.id;
      record.name = domain.name;
      record.provider = domain.provider;
      record.displayName = domain.displayName;
      record.dimensions = domain.dimensions;
      record.isArchived = domain.isArchived;
      record.createdAt = domain.createdAt;
      record.updatedAt = domain.updatedAt;
      record.inputTokenCost = domain.inputTokenCost ?? null;
      record.outputTokenCost = domain.outputTokenCost ?? null;
      return record;
    }

    if (domain instanceof ImageGenerationModel) {
      const record = new ImageGenerationModelRecord();
      record.id = domain.id;
      record.name = domain.name;
      record.provider = domain.provider;
      record.displayName = domain.displayName;
      record.isArchived = domain.isArchived;
      record.createdAt = domain.createdAt;
      record.updatedAt = domain.updatedAt;
      record.inputTokenCost = domain.inputTokenCost ?? null;
      record.outputTokenCost = domain.outputTokenCost ?? null;
      return record;
    }

    if (domain instanceof OcrModel) {
      const record = new OcrModelRecord();
      record.id = domain.id;
      record.name = domain.name;
      record.provider = domain.provider;
      record.displayName = domain.displayName;
      record.isArchived = domain.isArchived;
      record.createdAt = domain.createdAt;
      record.updatedAt = domain.updatedAt;
      return record;
    }

    throw new Error(`Unknown model domain type: ${domain.constructor.name}`);
  }
}
