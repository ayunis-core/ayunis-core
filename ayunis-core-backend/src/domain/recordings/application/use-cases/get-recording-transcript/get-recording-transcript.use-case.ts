import { Injectable, Logger } from '@nestjs/common';
import { HandleUnexpectedErrors } from 'src/common/decorators/handle-unexpected-errors.decorator';
import { RecordingRepository } from 'src/domain/recordings/application/ports/recording.repository.port';
import {
  RecordingNotFoundError,
  UnexpectedRecordingError,
} from 'src/domain/recordings/application/recordings.errors';
import { RecordingAccessService } from 'src/domain/recordings/application/services/recording-access.service';
import {
  RecordingSpeakersService,
  type RecordingTranscript,
} from 'src/domain/recordings/application/services/recording-speakers.service';
import { GetRecordingTranscriptQuery } from './get-recording-transcript.query';

/**
 * The recording's transcript as speaker turns, with its named speakers;
 * empty until it is transcribed.
 */
@Injectable()
export class GetRecordingTranscriptUseCase {
  private readonly logger = new Logger(GetRecordingTranscriptUseCase.name);

  constructor(
    private readonly repository: RecordingRepository,
    private readonly access: RecordingAccessService,
    private readonly speakers: RecordingSpeakersService,
  ) {}

  @HandleUnexpectedErrors(UnexpectedRecordingError)
  async execute(
    query: GetRecordingTranscriptQuery,
  ): Promise<RecordingTranscript> {
    const { recordingId } = query;
    this.logger.log({ recordingId }, 'Reading recording transcript');
    const recording = await this.repository.findById(recordingId);
    if (!recording) throw new RecordingNotFoundError(recordingId);
    await this.access.requireRead(recording);
    return this.speakers.transcriptOf(recording.id);
  }
}
