import type { EmbeddingModel } from 'src/domain/rag/embeddings/domain/embedding-model.entity';
import type { Embedding } from 'src/domain/rag/embeddings/domain/embedding.entity';
import type { EmbeddingInputType } from 'src/domain/rag/embeddings/domain/embedding-input-type.enum';

export interface EmbeddingsResponse {
  /** One embedding per input, in input order. */
  embeddings: Embedding[];
  /** The input tokens the provider billed; `null` when it reported none. */
  inputTokens: number | null;
}

export abstract class EmbeddingsHandler {
  /**
   * Handlers whose models embed queries and passages alike may ignore
   * `inputType`.
   */
  abstract embed(
    input: string[],
    model: EmbeddingModel,
    inputType: EmbeddingInputType,
  ): Promise<EmbeddingsResponse>;
  abstract isAvailable(): boolean;
}
