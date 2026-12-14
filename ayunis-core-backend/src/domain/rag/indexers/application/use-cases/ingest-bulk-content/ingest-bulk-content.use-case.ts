import { Injectable, Logger } from '@nestjs/common';
import { IndexRegistry } from 'src/domain/rag/indexers/application/services/indexer.registry';
import { IngestBulkContentCommand } from './ingest-bulk-content.command';
import { IndexEntry } from 'src/domain/rag/indexers/domain/index-entry.entity';
import { UnexpectedIndexError } from 'src/domain/rag/indexers/application/indexer.errors';
import { ApplicationError } from 'src/common/errors/base.error';
import type { UUID } from 'crypto';

@Injectable()
export class IngestBulkContentUseCase {
  private readonly logger = new Logger(IngestBulkContentUseCase.name);

  constructor(private readonly indexRegistry: IndexRegistry) {}

  /** Returns the catalog ID of the embedding model the entries are indexed with. */
  async execute(command: IngestBulkContentCommand): Promise<UUID> {
    try {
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
    } catch (error) {
      if (error instanceof ApplicationError) {
        throw error;
      }
      this.logger.error({ err: error as Error }, 'Failed to ingest content');
      throw new UnexpectedIndexError(error as Error);
    }
  }
}
