import { Injectable } from '@nestjs/common';
import type { UUID } from 'crypto';
import { PermittedEmbeddingModelNotFoundForOrgError } from 'src/domain/models/application/models.errors';
import { DeleteContentCommand } from 'src/domain/rag/indexers/application/use-cases/delete-content/delete-content.command';
import { DeleteContentUseCase } from 'src/domain/rag/indexers/application/use-cases/delete-content/delete-content.use-case';
import { IngestBulkContentCommand } from 'src/domain/rag/indexers/application/use-cases/ingest-bulk-content/ingest-bulk-content.command';
import { IngestBulkContentUseCase } from 'src/domain/rag/indexers/application/use-cases/ingest-bulk-content/ingest-bulk-content.use-case';
import { IndexType } from 'src/domain/rag/indexers/domain/value-objects/index-type.enum';
import { SplitTextCommand } from 'src/domain/rag/splitters/application/use-cases/split-text/split-text.command';
import { SplitTextUseCase } from 'src/domain/rag/splitters/application/use-cases/split-text/split-text.use-case';
import { SplitterType } from 'src/domain/rag/splitters/domain/splitter-type.enum';
import { SourceReindexRepository } from 'src/domain/sources/application/ports/source-reindex.repository.port';
import {
  TRANSCRIPT_SUMMARY_CHUNK_KIND,
  type TranscriptSummaryChunkMeta,
} from 'src/domain/sources/domain/transcript-chunk-position';
import { TextSourceContentChunk } from 'src/domain/sources/domain/source-content-chunk.entity';

/**
 * Splits a transcript's summary into chunks marked as part of that summary
 * and writes or removes their index entries under the transcript's source. Without a
 * permitted embedding model the chunks are kept and the source records no
 * model, so the next permitted one indexes them.
 */
@Injectable()
export class TranscriptSummaryIndexer {
  constructor(
    private readonly splitText: SplitTextUseCase,
    private readonly ingestBulkContent: IngestBulkContentUseCase,
    private readonly deleteContent: DeleteContentUseCase,
    private readonly reindexRepository: SourceReindexRepository,
  ) {}

  chunks(summaryId: UUID, summary: string): TextSourceContentChunk[] {
    const meta: TranscriptSummaryChunkMeta = {
      kind: TRANSCRIPT_SUMMARY_CHUNK_KIND,
      summaryId,
    };
    return this.splitText
      .execute(
        new SplitTextCommand(summary, SplitterType.RECURSIVE, {
          chunkSize: 2000,
          chunkOverlap: 200,
        }),
      )
      .chunks.map(
        (chunk) => new TextSourceContentChunk({ content: chunk.text, meta }),
      );
  }

  async ingest(
    sourceId: UUID,
    orgId: UUID,
    chunks: TextSourceContentChunk[],
  ): Promise<void> {
    try {
      await this.ingestBulkContent.execute(
        new IngestBulkContentCommand({
          orgId,
          entries: chunks.map((chunk) => ({
            documentId: sourceId,
            chunkId: chunk.id,
            content: chunk.content,
          })),
          type: IndexType.PARENT_CHILD,
        }),
      );
    } catch (error) {
      if (!(error instanceof PermittedEmbeddingModelNotFoundForOrgError))
        throw error;
      await this.reindexRepository.recordEmbeddingModel(sourceId, null);
    }
  }

  async remove(sourceId: UUID, chunkIds: UUID[]): Promise<void> {
    await this.deleteContent.execute(
      new DeleteContentCommand({
        documentId: sourceId,
        type: IndexType.PARENT_CHILD,
        chunkIds,
      }),
    );
  }
}
