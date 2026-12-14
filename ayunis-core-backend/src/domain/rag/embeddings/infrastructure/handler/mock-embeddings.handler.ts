import { Injectable } from '@nestjs/common';
import {
  EmbeddingsHandler,
  type EmbeddingsResponse,
} from 'src/domain/rag/embeddings/application/ports/embeddings.handler.port';
import type { EmbeddingModel } from 'src/domain/rag/embeddings/domain/embedding-model.entity';
import { Embedding } from 'src/domain/rag/embeddings/domain/embedding.entity';

// Real providers bill input tokens; reporting a deterministic count keeps
// billed document processing working under mock inference.
const MOCK_CHARACTERS_PER_TOKEN = 4;

@Injectable()
export class MockEmbeddingsHandler extends EmbeddingsHandler {
  embed(input: string[], model: EmbeddingModel): Promise<EmbeddingsResponse> {
    const vector = Array<number>(model.dimensions).fill(1);
    const embeddings = input.map(
      (text) => new Embedding([...vector], text, model),
    );
    const inputTokens = input.reduce(
      (total, text) =>
        total + Math.max(1, Math.ceil(text.length / MOCK_CHARACTERS_PER_TOKEN)),
      0,
    );
    return Promise.resolve({ embeddings, inputTokens });
  }

  isAvailable(): boolean {
    return true;
  }
}
