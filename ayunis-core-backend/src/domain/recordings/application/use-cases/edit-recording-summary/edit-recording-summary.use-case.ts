import { Injectable, Logger } from '@nestjs/common';
import { Transactional } from '@nestjs-cls/transactional';
import { HandleUnexpectedErrors } from 'src/common/decorators/handle-unexpected-errors.decorator';
import { RecordingRepository } from 'src/domain/recordings/application/ports/recording.repository.port';
import { RecordingSummaryRepository } from 'src/domain/recordings/application/ports/recording-summary.repository.port';
import {
  RecordingNotFoundError,
  RecordingSummaryNotEditableError,
  RecordingSummaryNotFoundError,
  UnexpectedRecordingError,
} from 'src/domain/recordings/application/recordings.errors';
import { RecordingAccessService } from 'src/domain/recordings/application/services/recording-access.service';
import { IndexTranscriptSummaryCommand } from 'src/domain/sources/application/use-cases/index-transcript-summary/index-transcript-summary.command';
import { ReplaceTranscriptSummaryUseCase } from 'src/domain/sources/application/use-cases/replace-transcript-summary/replace-transcript-summary.use-case';
import { EditRecordingSummaryCommand } from './edit-recording-summary.command';

/**
 * Replaces generated minutes with the user's text, together with their
 * search chunks and index entries, in one transaction: search, citations and
 * chats about the recording all read the edited text, or the edit fails as a
 * whole.
 */
@Injectable()
export class EditRecordingSummaryUseCase {
  private readonly logger = new Logger(EditRecordingSummaryUseCase.name);

  constructor(
    private readonly recordings: RecordingRepository,
    private readonly summaries: RecordingSummaryRepository,
    private readonly access: RecordingAccessService,
    private readonly replaceTranscriptSummary: ReplaceTranscriptSummaryUseCase,
  ) {}

  @HandleUnexpectedErrors(UnexpectedRecordingError)
  @Transactional()
  async execute(command: EditRecordingSummaryCommand): Promise<string> {
    const { recordingId, summaryId, content } = command;
    this.logger.log({ recordingId, summaryId }, 'Editing recording summary');
    const recording = await this.recordings.findById(recordingId);
    if (!recording) throw new RecordingNotFoundError(recordingId);
    await this.access.requireWrite(recording);
    if (!(await this.summaries.findOfRecording(recordingId, summaryId))) {
      throw new RecordingSummaryNotFoundError(summaryId);
    }
    const audio = (await this.recordings.findAudio([recordingId])).get(
      recordingId,
    );
    if (!audio || !(await this.summaries.replaceContent(summaryId, content))) {
      throw new RecordingSummaryNotEditableError(summaryId);
    }
    // Rolls the content back when the audio source is gone with its
    // recording, or no longer indexed after a failed re-index.
    const indexed = await this.replaceTranscriptSummary.execute(
      new IndexTranscriptSummaryCommand(
        audio.sourceId,
        recording.orgId,
        summaryId,
        content,
      ),
    );
    if (!indexed) throw new RecordingSummaryNotEditableError(summaryId);
    return content;
  }
}
