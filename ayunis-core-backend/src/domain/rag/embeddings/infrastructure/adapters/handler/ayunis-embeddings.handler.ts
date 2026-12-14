import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { getAyunisInference } from 'src/common/clients/ayunis-inference/generated/ayunisInference';
import { InputType } from 'src/common/clients/ayunis-inference/generated/ayunisInference.schemas';
import {
  EmbeddingsHandler,
  type EmbeddingsResponse,
} from 'src/domain/rag/embeddings/application/ports/embeddings.handler.port';
import { NoEmbeddingsReturnedError } from 'src/domain/rag/embeddings/application/embeddings.errors';
import { EmbeddingInputType } from 'src/domain/rag/embeddings/domain/embedding-input-type.enum';
import { Embedding } from 'src/domain/rag/embeddings/domain/embedding.entity';
import type { EmbeddingModel } from 'src/domain/rag/embeddings/domain/embedding-model.entity';
import { EmbeddingsProvider } from 'src/domain/rag/embeddings/domain/embeddings-provider.enum';

const INPUT_TYPES: Record<EmbeddingInputType, InputType> = {
  [EmbeddingInputType.QUERY]: InputType.query,
  [EmbeddingInputType.PASSAGE]: InputType.passage,
};

/**
 * Embeds through ayunis-inference's `POST /embed`, which embeds queries and
 * passages differently.
 */
@Injectable()
export class AyunisEmbeddingsHandler extends EmbeddingsHandler {
  private readonly logger = new Logger(AyunisEmbeddingsHandler.name);

  constructor(private readonly configService: ConfigService) {
    super();
  }

  isAvailable(): boolean {
    return (
      !!this.configService.get<string>('embeddings.ayunis.baseURL') &&
      !!this.configService.get<string>('embeddings.ayunis.authToken')
    );
  }

  async embed(
    input: string[],
    model: EmbeddingModel,
    inputType: EmbeddingInputType,
  ): Promise<EmbeddingsResponse> {
    this.logger.log(
      { model: model.name, inputCount: input.length, inputType },
      'embed',
    );
    const { embeddings, usage } = await getAyunisInference().embed({
      model: model.name,
      input_type: INPUT_TYPES[inputType],
      texts: input,
    });
    if (embeddings.length !== input.length) {
      throw new NoEmbeddingsReturnedError(EmbeddingsProvider.AYUNIS, {
        model: model.name,
        inputCount: input.length,
        embeddingCount: embeddings.length,
      });
    }
    return {
      embeddings: embeddings.map(
        (vector, i) => new Embedding(vector, input[i], model),
      ),
      inputTokens: inputTokensOf(usage),
    };
  }
}

// Read defensively: an answer without usage must count as unreported
// usage, which billing handles, not fail on a missing property.
function inputTokensOf(
  usage: { input_tokens?: number } | undefined,
): number | null {
  return usage?.input_tokens ?? null;
}
