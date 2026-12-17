import { Injectable, Logger } from '@nestjs/common';
import { Transactional } from '@nestjs-cls/transactional';
import { HandleUnexpectedErrors } from 'src/common/decorators/handle-unexpected-errors.decorator';
import { RecordingRepository } from 'src/domain/recordings/application/ports/recording.repository.port';
import { RecordingSummaryRepository } from 'src/domain/recordings/application/ports/recording-summary.repository.port';
import {
  RecordingNotFoundError,
  RecordingSummaryNotFoundError,
  UnexpectedRecordingError,
} from 'src/domain/recordings/application/recordings.errors';
import { RecordingAccessService } from 'src/domain/recordings/application/services/recording-access.service';
import { DeleteTranscriptSummaryCommand } from 'src/domain/sources/application/use-cases/delete-transcript-summary/delete-transcript-summary.command';
import { DeleteTranscriptSummaryUseCase } from 'src/domain/sources/application/use-cases/delete-transcript-summary/delete-transcript-summary.use-case';
import { DeleteRecordingSummaryCommand } from './delete-recording-summary.command';

/**
 * Deletes one set of a recording's minutes with its search chunks and index
 * entries, in any state. The recording and then the minutes are locked, in
 * the order a run indexing them takes them, so a run indexing meanwhile
 * either finishes first and its chunks go too, or finds the minutes gone and
 * writes nothing.
 */
@Injectable()
export class DeleteRecordingSummaryUseCase {
  private readonly logger = new Logger(DeleteRecordingSummaryUseCase.name);

  constructor(
    private readonly recordings: RecordingRepository,
    private readonly summaries: RecordingSummaryRepository,
    private readonly access: RecordingAccessService,
    private readonly deleteTranscriptSummary: DeleteTranscriptSummaryUseCase,
  ) {}

  @HandleUnexpectedErrors(UnexpectedRecordingError)
  @Transactional()
  async execute(command: DeleteRecordingSummaryCommand): Promise<void> {
    const { recordingId, summaryId } = command;
    this.logger.log({ recordingId, summaryId }, 'Deleting recording summary');
    const recording = await this.recordings.findById(recordingId, {
      lock: true,
    });
    if (!recording) throw new RecordingNotFoundError(recordingId);
    await this.access.requireWrite(recording);
    const summary = await this.summaries.findOfRecording(
      recordingId,
      summaryId,
      { lock: true },
    );
    if (!summary) throw new RecordingSummaryNotFoundError(summaryId);
    const audio = (await this.recordings.findAudio([recordingId])).get(
      recordingId,
    );
    if (audio) {
      await this.deleteTranscriptSummary.execute(
        new DeleteTranscriptSummaryCommand(audio.sourceId, summaryId),
      );
    }
    await this.summaries.delete(summaryId);
  }
}
