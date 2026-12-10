import { Injectable } from '@nestjs/common';
import { ModelType } from 'src/domain/models/domain/value-objects/model-type.enum';
import { LanguageModelResponseDto } from 'src/domain/models/presenters/http/dto/language-model-response.dto';
import { EmbeddingModelResponseDto } from 'src/domain/models/presenters/http/dto/embedding-model-response.dto';
import { ModelResponseDto } from 'src/domain/models/presenters/http/dto/model-response.dto';
import { ImageGenerationModelResponseDto } from 'src/domain/models/presenters/http/dto/image-generation-model-response.dto';
import { OcrModelResponseDto } from 'src/domain/models/presenters/http/dto/ocr-model-response.dto';
import { LanguageModel } from 'src/domain/models/domain/models/language.model';
import { EmbeddingModel } from 'src/domain/models/domain/models/embedding.model';
import { ImageGenerationModel } from 'src/domain/models/domain/models/image-generation.model';
import { OcrModel } from 'src/domain/models/domain/models/ocr.model';
import { Model } from 'src/domain/models/domain/model.entity';

@Injectable()
export class CatalogModelResponseDtoMapper {
  toLanguageModelDto(model: LanguageModel): LanguageModelResponseDto {
    return {
      id: model.id,
      name: model.name,
      aliases: model.aliases,
      provider: model.provider,
      displayName: model.displayName,
      type: ModelType.LANGUAGE,
      isArchived: model.isArchived,
      canStream: model.canStream,
      canUseTools: model.canUseTools,
      isReasoning: model.isReasoning,
      canVision: model.canVision,
      contextWindowSize: model.contextWindowSize,
      hasProviderFault: model.hasProviderFault,
      createdAt: model.createdAt,
      updatedAt: model.updatedAt,
      inputTokenCost: model.inputTokenCost,
      outputTokenCost: model.outputTokenCost,
      tier: model.tier,
      description: model.description,
    };
  }

  toEmbeddingModelDto(model: EmbeddingModel): EmbeddingModelResponseDto {
    return {
      id: model.id,
      name: model.name,
      provider: model.provider,
      displayName: model.displayName,
      type: ModelType.EMBEDDING,
      isArchived: model.isArchived,
      dimensions: model.dimensions,
      createdAt: model.createdAt,
      updatedAt: model.updatedAt,
      inputTokenCost: model.inputTokenCost,
      outputTokenCost: model.outputTokenCost,
    };
  }

  toImageGenerationModelDto(
    model: ImageGenerationModel,
  ): ImageGenerationModelResponseDto {
    return {
      id: model.id,
      name: model.name,
      provider: model.provider,
      displayName: model.displayName,
      type: ModelType.IMAGE_GENERATION,
      isArchived: model.isArchived,
      createdAt: model.createdAt,
      updatedAt: model.updatedAt,
      inputTokenCost: model.inputTokenCost,
      outputTokenCost: model.outputTokenCost,
    };
  }

  toOcrModelDto(model: OcrModel): OcrModelResponseDto {
    return {
      id: model.id,
      name: model.name,
      provider: model.provider,
      displayName: model.displayName,
      type: ModelType.OCR,
      isArchived: model.isArchived,
      createdAt: model.createdAt,
      updatedAt: model.updatedAt,
    };
  }

  toDto(model: Model): ModelResponseDto {
    if (model instanceof LanguageModel) {
      return this.toLanguageModelDto(model);
    } else if (model instanceof EmbeddingModel) {
      return this.toEmbeddingModelDto(model);
    } else if (model instanceof ImageGenerationModel) {
      return this.toImageGenerationModelDto(model);
    } else if (model instanceof OcrModel) {
      return this.toOcrModelDto(model);
    }
    throw new Error(`Unknown model type: ${model.constructor.name}`);
  }

  toDtoArray(models: Model[]): ModelResponseDto[] {
    return models.map((model) => this.toDto(model));
  }
}
