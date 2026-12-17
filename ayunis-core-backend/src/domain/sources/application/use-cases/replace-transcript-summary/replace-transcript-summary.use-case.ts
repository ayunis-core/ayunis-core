import { Injectable, Logger } from '@nestjs/common';
import { Transactional } from '@nestjs-cls/transactional';
import { HandleUnexpectedErrors } from 'src/common/decorators/handle-unexpected-errors.decorator';
import { SourceTranscriptRepository } from 'src/domain/sources/application/ports/source-transcript.repository.port';
import { TranscriptSummaryIndexer } from 'src/domain/sources/application/services/transcript-summary-indexer.service';
import { UnexpectedSourceError } from 'src/domain/sources/application/sources.errors';
import { IndexTranscriptSummaryCommand } from 'src/domain/sources/application/use-cases/index-transcript-summary/index-transcript-summary.command';

/**
 * Replaces one searchable summary of a transcript, for an edited summary:
 * that summary's chunks and their index entries go, the new ones are written,
 * in one transaction holding the source's row lock, so a search never finds
 * both or neither, and a re-index running meanwhile reads one of them.
 * Returns false when the source is gone or neither READY nor REINDEXING.
 */
@Injectable()
export class ReplaceTranscriptSummaryUseCase {
  private readonly logger = new Logger(ReplaceTranscriptSummaryUseCase.name);

  constructor(
    private readonly transcripts: SourceTranscriptRepository,
    private readonly indexer: TranscriptSummaryIndexer,
  ) {}

  @HandleUnexpectedErrors(UnexpectedSourceError)
  @Transactional()
  async execute({
    sourceId,
    orgId,
    summaryId,
    summary,
  }: IndexTranscriptSummaryCommand): Promise<boolean> {
    this.logger.log({ sourceId, summaryId }, 'Replacing transcript summary');
    const chunks = this.indexer.chunks(summaryId, summary);
    const removed = await this.transcripts.replaceSummaryChunks(
      sourceId,
      summaryId,
      chunks,
    );
    if (removed === null) return false;
    await this.indexer.remove(sourceId, removed);
    await this.indexer.ingest(sourceId, orgId, chunks);
    return true;
  }
}
