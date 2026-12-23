import type {
  EmbeddingMeter,
  MeteredEmbeddingModel,
} from 'src/domain/rag/indexers/application/models/embedding-meter.model';

export interface SingleBillMeter extends EmbeddingMeter {
  /** Bills everything counted so far; call once all requests succeeded. */
  settle(): void;
}

/**
 * Lets several embedding requests be admitted and billed as one, so that work
 * which fails between them bills nothing. Missing tokens are still reported
 * right away: a paid request without them must not hand out its vectors.
 */
export function singleBillMeter(meter: EmbeddingMeter): SingleBillMeter {
  let admitted = false;
  let counted: { model: MeteredEmbeddingModel; inputTokens: number } | null =
    null;
  return {
    async admit(model) {
      if (admitted) return;
      await meter.admit(model);
      admitted = true;
    },
    count(model, inputTokens) {
      if (inputTokens === null) {
        meter.count(model, null);
        return;
      }
      counted = {
        model,
        inputTokens: (counted?.inputTokens ?? 0) + inputTokens,
      };
    },
    settle() {
      if (counted) meter.count(counted.model, counted.inputTokens);
      counted = null;
    },
  };
}
