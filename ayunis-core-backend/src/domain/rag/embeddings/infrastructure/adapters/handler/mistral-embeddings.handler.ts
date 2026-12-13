import { Injectable, Logger } from '@nestjs/common';
import {
  EmbeddingsHandler,
  type EmbeddingsResponse,
} from 'src/domain/rag/embeddings/application/ports/embeddings.handler.port';
import { Embedding } from 'src/domain/rag/embeddings/domain/embedding.entity';
import { Mistral } from '@mistralai/mistralai';
import type { EmbeddingResponse } from '@mistralai/mistralai/models/components';
import { ConfigService } from '@nestjs/config';
import { EmbeddingModel } from 'src/domain/rag/embeddings/domain/embedding-model.entity';
import { EmbeddingsProvider } from 'src/domain/rag/embeddings/domain/embeddings-provider.enum';
import { NoEmbeddingsReturnedError } from 'src/domain/rag/embeddings/application/embeddings.errors';
import retryWithBackoff from 'src/common/util/retryWithBackoff';
import { isTransientMistralError } from 'src/common/util/mistral-transient-error';

// Embeddings are small, fast requests (healthy p95 ~1.3s). The tight
// per-attempt timeout turns a stalled connection into a quick retry instead
// of an indefinite hang that also wedges a slot in the global embeddings
// queue (AYC-422).
const EMBEDDINGS_TIMEOUT_MS = 30_000;

@Injectable()
export class MistralEmbeddingsHandler extends EmbeddingsHandler {
  private readonly logger = new Logger(MistralEmbeddingsHandler.name);

  private readonly mistral: Mistral;

  constructor(private readonly configService: ConfigService) {
    super();
    this.mistral = new Mistral({
      apiKey: this.configService.get('embeddings.mistral.apiKey'),
      server: 'eu',
      serverURL: this.configService.get('embeddings.mistral.serverUrl'),
      timeoutMs: EMBEDDINGS_TIMEOUT_MS,
    });
  }

  isAvailable(): boolean {
    return !!this.configService.get('embeddings.mistral.apiKey');
  }

  async embed(
    input: string[],
    model: EmbeddingModel,
  ): Promise<EmbeddingsResponse> {
    this.logger.log({ model: model.name, inputCount: input.length }, 'embed');
    const embeddingsBatchResponse = await retryWithBackoff({
      fn: () =>
        this.mistral.embeddings.create({
          model: model.name,
          inputs: input,
        }),
      maxRetries: 3,
      delay: 2000,
      retryIfError: (error: Error) => {
        const isTransient = isTransientMistralError(error);
        if (isTransient) {
          this.logger.warn(
            { err: error },
            'Retrying Mistral embeddings after transient error',
          );
        }
        return isTransient;
      },
    });

    return {
      embeddings: this.inInputOrder(embeddingsBatchResponse, input, model),
      inputTokens: promptTokensOf(embeddingsBatchResponse.usage),
    };
  }

  // Callers pair embeddings with their inputs by position; the API only
  // guarantees the pairing through `index`, not through response order.
  private inInputOrder(
    response: EmbeddingResponse,
    input: string[],
    model: EmbeddingModel,
  ): Embedding[] {
    const embeddings = response.data.map((data) => {
      if (!data.embedding) {
        this.logger.error(
          { model: model.name },
          'No embedding returned from Mistral',
        );
        throw new NoEmbeddingsReturnedError(EmbeddingsProvider.MISTRAL, {
          data,
        });
      }
      if (data.index === undefined) {
        this.logger.error(
          { model: model.name },
          'No index returned from Mistral',
        );
        throw new NoEmbeddingsReturnedError(EmbeddingsProvider.MISTRAL, {
          data,
        });
      }
      return {
        index: data.index,
        embedding: new Embedding(data.embedding, input[data.index], model),
      };
    });
    embeddings.sort((a, b) => a.index - b.index);
    return embeddings.map(({ embedding }) => embedding);
  }
}

// Read defensively: a response without usage must count as unreported
// usage, which billing handles, not fail on a missing property.
function promptTokensOf(
  usage: { promptTokens?: number } | undefined,
): number | null {
  return usage?.promptTokens ?? null;
}
