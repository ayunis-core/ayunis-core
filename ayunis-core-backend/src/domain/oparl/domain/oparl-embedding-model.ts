import type { Model } from 'src/domain/models/domain/model.entity';
import { EmbeddingModel } from 'src/domain/models/domain/models/embedding.model';

/** The catalog model if the mirror can be embedded with it: an embedding model that is not archived. */
export function usableEmbeddingModel(model: Model): EmbeddingModel | null {
  return model instanceof EmbeddingModel && !model.isArchived ? model : null;
}
