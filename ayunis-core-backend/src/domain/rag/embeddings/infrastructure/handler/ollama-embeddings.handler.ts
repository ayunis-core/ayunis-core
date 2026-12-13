import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Ollama } from 'ollama';
import {
  EmbeddingsHandler,
  type EmbeddingsResponse,
} from 'src/domain/rag/embeddings/application/ports/embeddings.handler.port';
import { Embedding } from 'src/domain/rag/embeddings/domain/embedding.entity';
import type { EmbeddingModel } from 'src/domain/rag/embeddings/domain/embedding-model.entity';

@Injectable()
export class OllamaEmbeddingsHandler extends EmbeddingsHandler {
  private readonly client: Ollama;

  constructor(private readonly configService: ConfigService) {
    super();
    this.client = new Ollama({
      host: configService.get('embeddings.ollama.baseURL'),
    });
  }

  isAvailable(): boolean {
    return !!this.configService.get('embeddings.ollama.baseURL');
  }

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
