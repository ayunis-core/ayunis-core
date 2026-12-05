import type { EmbeddingModel } from 'src/domain/rag/embeddings/domain/embedding-model.entity';
import type { Embedding } from 'src/domain/rag/embeddings/domain/embedding.entity';

export interface EmbeddingsResponse {
  /** One embedding per input, in input order. */
  embeddings: Embedding[];
  /** The input tokens the provider billed; `null` when it reported none. */
  inputTokens: number | null;
}

export abstract class EmbeddingsHandler {
  abstract embed(
    input: string[],
    model: EmbeddingModel,
  ): Promise<EmbeddingsResponse>;
  abstract isAvailable(): boolean;
}
