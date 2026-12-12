import type { UUID } from 'crypto';
import type { EmbeddingModel } from 'src/domain/rag/embeddings/domain/embedding-model.entity';
import type { EmbeddingInputType } from 'src/domain/rag/embeddings/domain/embedding-input-type.enum';
import { EmbeddingPriority } from 'src/domain/rag/embeddings/domain/embedding-priority.enum';

export class EmbedTextCommand {
  model: EmbeddingModel;
  texts: string[];
  inputType: EmbeddingInputType;
  priority: EmbeddingPriority;

  constructor(params: {
    model: EmbeddingModel;
    texts: string[];
    inputType: EmbeddingInputType;
    /** Absent for platform work (e.g. the OParl mirror) that no org pays for. */
    orgId?: UUID;
    priority?: EmbeddingPriority;
  }) {
    this.model = params.model;
    this.texts = params.texts;
    this.inputType = params.inputType;
    // Default to the low-priority ingestion lane; only retrieval is elevated.
    this.priority = params.priority ?? EmbeddingPriority.INGESTION;
  }
}
