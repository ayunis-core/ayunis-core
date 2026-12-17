import { Injectable, Logger } from '@nestjs/common';
import { HandleUnexpectedErrors } from 'src/common/decorators/handle-unexpected-errors.decorator';
import type { RecordingSpeaker } from 'src/domain/recordings/application/models/recording-speaker.model';
import { RecordingRepository } from 'src/domain/recordings/application/ports/recording.repository.port';
import { RecordingSummaryRepository } from 'src/domain/recordings/application/ports/recording-summary.repository.port';
import {
  RecordingNotFoundError,
  RecordingSummaryNotFoundError,
  UnexpectedRecordingError,
} from 'src/domain/recordings/application/recordings.errors';
import { RecordingAccessService } from 'src/domain/recordings/application/services/recording-access.service';
import { RecordingSpeakersService } from 'src/domain/recordings/application/services/recording-speakers.service';
import { RecordingSummaryStatus } from 'src/domain/recordings/domain/recording-summary-status.enum';
import type { RecordingSummary } from 'src/domain/recordings/domain/recording-summary.entity';
import { GetRecordingSummaryQuery } from './get-recording-summary.query';

export interface ReadRecordingSummary {
  summary: RecordingSummary;
  /** The speakers the summary may refer to, with their names. */
  speakers: RecordingSpeaker[];
}

/** A recording's generated minutes, for those who may read the recording. */
@Injectable()
export class GetRecordingSummaryUseCase {
  private readonly logger = new Logger(GetRecordingSummaryUseCase.name);

  constructor(
    private readonly recordings: RecordingRepository,
    private readonly summaries: RecordingSummaryRepository,
    private readonly access: RecordingAccessService,
    private readonly speakers: RecordingSpeakersService,
  ) {}

  @HandleUnexpectedErrors(UnexpectedRecordingError)
  async execute(
    query: GetRecordingSummaryQuery,
  ): Promise<ReadRecordingSummary> {
    const { recordingId, summaryId } = query;
    this.logger.log({ recordingId, summaryId }, 'Reading recording summary');
    const recording = await this.recordings.findById(recordingId);
    if (!recording) throw new RecordingNotFoundError(recordingId);
    await this.access.requireRead(recording);
    const summary = await this.summaries.findOfRecording(
      recording.id,
      summaryId,
    );
    if (summary?.status !== RecordingSummaryStatus.READY) {
      throw new RecordingSummaryNotFoundError(summaryId);
    }
    return {
      summary,
      speakers: await this.speakers.speakersOf(recording.id),
    };
  }
}
