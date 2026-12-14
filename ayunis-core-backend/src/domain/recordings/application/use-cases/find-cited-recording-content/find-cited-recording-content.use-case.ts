import { Injectable, Logger } from '@nestjs/common';
import { HandleUnexpectedErrors } from 'src/common/decorators/handle-unexpected-errors.decorator';
import type { CitedRecording } from 'src/domain/recordings/application/models/recording-search.model';
import {
  nameOfSpeaker,
  resolveSpeakerNames,
} from 'src/domain/recordings/application/models/recording-speaker.model';
import { UnexpectedRecordingError } from 'src/domain/recordings/application/recordings.errors';
import { RecordingSpeakersService } from 'src/domain/recordings/application/services/recording-speakers.service';
import { FindCitedRecordingQuery } from 'src/domain/recordings/application/use-cases/find-cited-recording/find-cited-recording.query';
import { FindCitedRecordingUseCase } from 'src/domain/recordings/application/use-cases/find-cited-recording/find-cited-recording.use-case';
import { FindCitedRecordingContentQuery } from './find-cited-recording-content.query';

export interface CitedRecordingSpeaker {
  number: number;
  /** Null while the speaker is unnamed. */
  name: string | null;
}

export interface CitedRecordingContent {
  recording: CitedRecording;
  /** The cited text with its speakers named, as the recording search returns it. */
  content: string;
  /** The query's speakers with the names the content shows. */
  speakers: CitedRecordingSpeaker[];
}

/**
 * A cited recording, under the conditions of `FindCitedRecordingUseCase`,
 * with the cited text named like the search result the model saw.
 */
@Injectable()
export class FindCitedRecordingContentUseCase {
  private readonly logger = new Logger(FindCitedRecordingContentUseCase.name);

  constructor(
    private readonly findCitedRecording: FindCitedRecordingUseCase,
    private readonly speakers: RecordingSpeakersService,
  ) {}

  @HandleUnexpectedErrors(UnexpectedRecordingError)
  async execute(
    query: FindCitedRecordingContentQuery,
  ): Promise<CitedRecordingContent> {
    const { recordingId, workspaceId } = query;
    this.logger.log({ recordingId, workspaceId }, 'Finding cited content');
    const recording = await this.findCitedRecording.execute(
      new FindCitedRecordingQuery(recordingId, workspaceId),
    );
    const speakers = await this.speakers.namedSpeakersOf(recording.id);
    return {
      recording,
      content: resolveSpeakerNames(query.content, speakers),
      speakers: query.speakerNumbers.map((number) => ({
        number,
        name: nameOfSpeaker(number, speakers),
      })),
    };
  }
}
