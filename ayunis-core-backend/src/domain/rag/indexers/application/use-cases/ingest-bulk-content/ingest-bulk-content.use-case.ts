import { Injectable } from '@nestjs/common';
import { HandleUnexpectedErrors } from 'src/common/decorators/handle-unexpected-errors.decorator';
import { IndexRegistry } from 'src/domain/rag/indexers/application/services/indexer.registry';
import { IngestBulkContentCommand } from './ingest-bulk-content.command';
import { IndexEntry } from 'src/domain/rag/indexers/domain/index-entry.entity';
import { UnexpectedIndexError } from 'src/domain/rag/indexers/application/indexer.errors';
import type { UUID } from 'crypto';

@Injectable()
export class IngestBulkContentUseCase {
  constructor(private readonly indexRegistry: IndexRegistry) {}

  /** Returns the catalog ID of the embedding model the entries are indexed with. */
  @HandleUnexpectedErrors(UnexpectedIndexError)
  async execute(command: IngestBulkContentCommand): Promise<UUID> {
    const index = this.indexRegistry.get(command.type);
    return await index.ingestBulk({
      orgId: command.orgId,
      entries: command.entries.map((entry) => ({
        indexEntry: new IndexEntry({
          relatedDocumentId: entry.documentId,
          relatedChunkId: entry.chunkId,
        }),
        content: entry.content,
      })),
      precomputedEmbeddings: command.precomputedEmbeddings,
      priority: command.priority,
      meter: command.meter,
    });
  }
}
