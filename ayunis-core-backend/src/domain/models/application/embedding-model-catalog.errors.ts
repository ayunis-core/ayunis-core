import type { UUID } from 'crypto';
import { ApplicationError } from 'src/common/errors/base.error';
import type { EmbeddingModelVectorField } from 'src/domain/models/domain/models/embedding.model';

export enum EmbeddingModelCatalogErrorCode {
  EMBEDDING_MODEL_IN_USE = 'EMBEDDING_MODEL_IN_USE',
}

export class EmbeddingModelInUseError extends ApplicationError {
  constructor(modelId: UUID, fields: EmbeddingModelVectorField[]) {
    super(
      'Cannot change the name or dimensions of an embedding model while documents are indexed with it.',
      EmbeddingModelCatalogErrorCode.EMBEDDING_MODEL_IN_USE,
      409,
      { modelId, fields },
    );
  }
}
