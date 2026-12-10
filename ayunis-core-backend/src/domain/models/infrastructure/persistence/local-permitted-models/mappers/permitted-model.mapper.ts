import {
  PermittedEmbeddingModel,
  PermittedImageGenerationModel,
  PermittedLanguageModel,
  PermittedModel,
  PermittedOcrModel,
} from 'src/domain/models/domain/permitted-model.entity';
import { PermittedModelRecord } from 'src/domain/models/infrastructure/persistence/local-permitted-models/schema/permitted-model.record';
import { Injectable } from '@nestjs/common';
import { ModelMapper } from 'src/domain/models/infrastructure/persistence/local-models/mappers/model.mapper';
import {
  EmbeddingModelRecord,
  ImageGenerationModelRecord,
  LanguageModelRecord,
  OcrModelRecord,
} from 'src/domain/models/infrastructure/persistence/local-models/schema/model.record';
import { LanguageModel } from 'src/domain/models/domain/models/language.model';
import { EmbeddingModel } from 'src/domain/models/domain/models/embedding.model';

@Injectable()
export class PermittedModelMapper {
  constructor(private readonly modelMapper: ModelMapper) {}

  toDomain(record: PermittedModelRecord): PermittedModel {
    const params = {
      id: record.id,
      orgId: record.orgId,
      isDefault: record.isDefault ?? false,
      anonymousOnly: record.anonymousOnly,
      memoryAccess: record.memoryAccess,
      chatHistoryAccess: record.chatHistoryAccess,
      scope: record.scope,
      scopeId: record.scopeId,
      createdAt: record.createdAt,
      updatedAt: record.updatedAt,
    };
    const model = this.modelMapper.toDomain(record.model);
    if (record.model instanceof LanguageModelRecord) {
      return new PermittedLanguageModel({
        ...params,
        model: model as LanguageModel,
      });
    }
    if (record.model instanceof EmbeddingModelRecord) {
      return new PermittedEmbeddingModel({
        ...params,
        model: model as EmbeddingModel,
      });
    }
    if (record.model instanceof ImageGenerationModelRecord) {
      return new PermittedImageGenerationModel({ ...params, model });
    }
    if (record.model instanceof OcrModelRecord) {
      return new PermittedOcrModel({ ...params, model });
    }
    throw new Error('Unknown model record type');
  }

  toRecord(domain: PermittedModel): PermittedModelRecord {
    const record = new PermittedModelRecord();
    record.id = domain.id;
    record.modelId = domain.model.id;
    record.model = this.modelMapper.toRecord(domain.model);
    record.orgId = domain.orgId;
    record.anonymousOnly = domain.anonymousOnly;
    record.memoryAccess = domain.memoryAccess;
    record.chatHistoryAccess = domain.chatHistoryAccess;
    record.scope = domain.scope;
    record.scopeId = domain.scopeId;
    record.createdAt = domain.createdAt;
    record.updatedAt = domain.updatedAt;
    return record;
  }
}
