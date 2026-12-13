import type { EmbeddingMeter } from 'src/domain/rag/indexers/application/models/embedding-meter.model';
import type { UUID } from 'crypto';
import type { EmbeddingPriority } from 'src/domain/rag/embeddings/domain/embedding-priority.enum';

export class PrepareEmbeddingsCommand {
  orgId: UUID;
  contents: string[];
  priority?: EmbeddingPriority;
  meter?: EmbeddingMeter;

  constructor(params: {
    orgId: UUID;
    contents: string[];
    priority?: EmbeddingPriority;
    meter?: EmbeddingMeter;
  }) {
    this.orgId = params.orgId;
    this.contents = params.contents;
    this.priority = params.priority;
    this.meter = params.meter;
  }
}
