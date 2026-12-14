import { Injectable } from '@nestjs/common';
import { ModelType } from 'src/domain/models/domain/value-objects/model-type.enum';
import { LanguageModelResponseDto } from 'src/domain/models/presenters/http/dtos/language-model-response.dto';
import { EmbeddingModelResponseDto } from 'src/domain/models/presenters/http/dtos/embedding-model-response.dto';
import { ModelResponseDto } from 'src/domain/models/presenters/http/dtos/model-response.dto';
import { ImageGenerationModelResponseDto } from 'src/domain/models/presenters/http/dtos/image-generation-model-response.dto';
import { LanguageModel } from 'src/domain/models/domain/models/language.model';
import { EmbeddingModel } from 'src/domain/models/domain/models/embedding.model';
import { ImageGenerationModel } from 'src/domain/models/domain/models/image-generation.model';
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

  toDto(model: Model): ModelResponseDto {
    if (model instanceof LanguageModel) {
      return this.toLanguageModelDto(model);
    } else if (model instanceof EmbeddingModel) {
      return this.toEmbeddingModelDto(model);
    } else if (model instanceof ImageGenerationModel) {
      return this.toImageGenerationModelDto(model);
    }
    throw new Error(`Unknown model type: ${model.constructor.name}`);
  }

  toDtoArray(models: Model[]): ModelResponseDto[] {
    return models.map((model) => this.toDto(model));
  }
}
