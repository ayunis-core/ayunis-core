import { Injectable, Logger } from '@nestjs/common';
import { Transactional } from '@nestjs-cls/transactional';
import { HandleUnexpectedErrors } from 'src/common/decorators/handle-unexpected-errors.decorator';
import { SourceTranscriptRepository } from 'src/domain/sources/application/ports/source-transcript.repository.port';
import { TranscriptSummaryIndexer } from 'src/domain/sources/application/services/transcript-summary-indexer.service';
import { UnexpectedSourceError } from 'src/domain/sources/application/sources.errors';
import { DeleteTranscriptSummaryCommand } from './delete-transcript-summary.command';

/**
 * Removes one searchable summary of a transcript: its chunks and their index
 * entries, in one transaction holding the source's row lock, so a re-index
 * running meanwhile reads the chunks before or after. The transcript and its
 * other summaries stay.
 */
@Injectable()
export class DeleteTranscriptSummaryUseCase {
  private readonly logger = new Logger(DeleteTranscriptSummaryUseCase.name);

  constructor(
    private readonly transcripts: SourceTranscriptRepository,
    private readonly indexer: TranscriptSummaryIndexer,
  ) {}

  @HandleUnexpectedErrors(UnexpectedSourceError)
  @Transactional()
  async execute({
    sourceId,
    summaryId,
  }: DeleteTranscriptSummaryCommand): Promise<void> {
    this.logger.log({ sourceId, summaryId }, 'Deleting transcript summary');
    const removed = await this.transcripts.removeSummaryChunks(
      sourceId,
      summaryId,
    );
    await this.indexer.remove(sourceId, removed);
  }
}
