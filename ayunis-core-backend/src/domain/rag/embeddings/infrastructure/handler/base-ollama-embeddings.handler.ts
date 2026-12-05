import { Ollama } from 'ollama';
import {
  EmbeddingsHandler,
  type EmbeddingsResponse,
} from 'src/domain/rag/embeddings/application/ports/embeddings.handler';
import { Embedding } from 'src/domain/rag/embeddings/domain/embedding.entity';
import { EmbeddingModel } from 'src/domain/models/domain/models/embedding.model';
import { Injectable } from '@nestjs/common';

@Injectable()
export abstract class BaseOllamaEmbeddingsHandler extends EmbeddingsHandler {
  protected client: Ollama;

  async embed(
    input: string[],
    model: EmbeddingModel,
  ): Promise<EmbeddingsResponse> {
    const ollamaEmbeddingsResponse = await this.client.embed({
      model: model.name,
      input: input,
    });
    const embeddings = ollamaEmbeddingsResponse.embeddings.map(
      (embedding, i) => {
        return new Embedding(embedding, input[i], model);
      },
    );
    return {
      embeddings,
      inputTokens:
        typeof ollamaEmbeddingsResponse.prompt_eval_count === 'number'
          ? ollamaEmbeddingsResponse.prompt_eval_count
          : null,
    };
  }
}
