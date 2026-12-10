import type { UUID } from 'crypto';
import type { ModelProvider } from 'src/domain/models/domain/value-objects/model-provider.enum';
import type { Model } from 'src/domain/models/domain/model.entity';
import type { EmbeddingModel } from 'src/domain/models/domain/models/embedding.model';
import type { ImageGenerationModel } from 'src/domain/models/domain/models/image-generation.model';
import type { LanguageModel } from 'src/domain/models/domain/models/language.model';
import type { OcrModel } from 'src/domain/models/domain/models/ocr.model';

export type FindOneModelParams =
  | {
      id: UUID;
    }
  | {
      name: string;
      provider: ModelProvider;
    };

export abstract class ModelsRepository {
  abstract findAll(): Promise<Model[]>;
  abstract findOne(params: FindOneModelParams): Promise<Model | undefined>;
  abstract withCatalogModelLocked<Result>(
    id: UUID,
    operation: (model: Model | undefined) => Promise<Result>,
  ): Promise<Result>;
  abstract findOneLanguage(id: UUID): Promise<LanguageModel | undefined>;
  abstract findOneEmbedding(id: UUID): Promise<EmbeddingModel | undefined>;
  abstract findOneImageGeneration(
    id: UUID,
  ): Promise<ImageGenerationModel | undefined>;
  abstract findOneOcr(id: UUID): Promise<OcrModel | undefined>;
  abstract save(model: Model): Promise<void>;
  abstract delete(id: UUID): Promise<void>;
}
