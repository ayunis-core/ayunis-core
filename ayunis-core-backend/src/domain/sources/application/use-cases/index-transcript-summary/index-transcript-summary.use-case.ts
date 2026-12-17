import { Injectable, Logger } from '@nestjs/common';
import { Transactional } from '@nestjs-cls/transactional';
import { HandleUnexpectedErrors } from 'src/common/decorators/handle-unexpected-errors.decorator';
import { SourceTranscriptRepository } from 'src/domain/sources/application/ports/source-transcript.repository.port';
import { TranscriptSummaryIndexer } from 'src/domain/sources/application/services/transcript-summary-indexer.service';
import { UnexpectedSourceError } from 'src/domain/sources/application/sources.errors';
import type { TextSourceContentChunk } from 'src/domain/sources/domain/source-content-chunk.entity';
import { IndexTranscriptSummaryCommand } from './index-transcript-summary.command';

/**
 * Makes one of a transcript's summaries searchable under the transcript's
 * source, in chunks marked as part of that summary
 * (`TRANSCRIPT_SUMMARY_CHUNK_KIND` with its id). A summary is indexed once:
 * when it already has chunks nothing is added, so a retried job does not
 * index it twice. Chunks and index entries are written
 * in one transaction holding the source's row lock, so a deleted source gets
 * neither. Returns false when the source is gone or neither READY nor
 * REINDEXING.
 */
@Injectable()
export class IndexTranscriptSummaryUseCase {
  private readonly logger = new Logger(IndexTranscriptSummaryUseCase.name);

  constructor(
    private readonly transcripts: SourceTranscriptRepository,
    private readonly indexer: TranscriptSummaryIndexer,
  ) {}

  @HandleUnexpectedErrors(UnexpectedSourceError)
  async execute(command: IndexTranscriptSummaryCommand): Promise<boolean> {
    this.logger.log(
      { sourceId: command.sourceId, summaryId: command.summaryId },
      'Indexing transcript summary',
    );
    return this.index(
      command,
      this.indexer.chunks(command.summaryId, command.summary),
    );
  }

  @Transactional()
  private async index(
    { sourceId, orgId, summaryId }: IndexTranscriptSummaryCommand,
    chunks: TextSourceContentChunk[],
  ): Promise<boolean> {
    const outcome = await this.transcripts.addSummaryChunks(
      sourceId,
      summaryId,
      chunks,
    );
    if (outcome === 'source_gone') return false;
    if (outcome === 'added') await this.indexer.ingest(sourceId, orgId, chunks);
    return true;
  }
}
