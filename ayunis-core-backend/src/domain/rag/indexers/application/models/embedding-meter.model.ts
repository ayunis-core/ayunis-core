import type { EmbeddingModel } from 'src/domain/models/domain/models/embedding.model';

/** The catalog embedding model a request embeds with, priced by its token costs. */
export type MeteredEmbeddingModel = Pick<
  EmbeddingModel,
  'provider' | 'name' | 'inputTokenCost' | 'outputTokenCost'
>;

/**
 * Accounts for the embedding provider calls of one piece of paid work, such
 * as a source processing attempt. Without a meter, embedding is unbilled.
 */
export interface EmbeddingMeter {
  /**
   * Called before embedding with `model`; rejects when no further paid call
   * may be made.
   */
  admit(model: MeteredEmbeddingModel): Promise<void>;
  /**
   * Called once an embedding request has returned with the input tokens its
   * provider calls reported, `null` when any of them reported none; throws
   * when that request was paid.
   */
  count(model: MeteredEmbeddingModel, inputTokens: number | null): void;
}
