import { Injectable, Logger } from '@nestjs/common';
import { HandleUnexpectedErrors } from 'src/common/decorators/handle-unexpected-errors.decorator';
import type { UUID } from 'crypto';
import {
  citedRecordingSummary,
  type CitedRecording,
  type CitedRecordingSummary,
} from 'src/domain/recordings/application/models/recording-search.model';
import {
  nameOfSpeaker,
  resolveSpeakerNames,
} from 'src/domain/recordings/application/models/recording-speaker.model';
import { RecordingSummaryRepository } from 'src/domain/recordings/application/ports/recording-summary.repository.port';
import {
  RecordingSummaryNotFoundError,
  UnexpectedRecordingError,
} from 'src/domain/recordings/application/recordings.errors';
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
  /** The speakers of a cited transcript chunk with the names the content shows. */
  speakers: CitedRecordingSpeaker[];
  /** The minutes a cited summary chunk is part of. */
  summary: CitedRecordingSummary | null;
}

/**
 * A cited recording, under the conditions of `FindCitedRecordingUseCase`,
 * with the cited text named like the search result the model saw. A cited
 * summary chunk of minutes deleted since is `RecordingSummaryNotFoundError`.
 */
@Injectable()
export class FindCitedRecordingContentUseCase {
  private readonly logger = new Logger(FindCitedRecordingContentUseCase.name);

  constructor(
    private readonly findCitedRecording: FindCitedRecordingUseCase,
    private readonly speakers: RecordingSpeakersService,
    private readonly summaries: RecordingSummaryRepository,
  ) {}

  @HandleUnexpectedErrors(UnexpectedRecordingError)
  async execute(
    query: FindCitedRecordingContentQuery,
  ): Promise<CitedRecordingContent> {
    const { recordingId, workspaceId, position } = query;
    this.logger.log({ recordingId, workspaceId }, 'Finding cited content');
    const recording = await this.findCitedRecording.execute(
      new FindCitedRecordingQuery(recordingId, workspaceId),
    );
    const [speakers, summary] = await Promise.all([
      this.speakers.namedSpeakersOf(recording.id),
      position.kind === 'summary'
        ? this.findSummary(recording.id, position.summaryId)
        : null,
    ]);
    const speakerNumbers =
      position.kind === 'transcript' ? position.speakerNumbers : [];
    return {
      recording,
      content: resolveSpeakerNames(query.content, speakers),
      speakers: speakerNumbers.map((number) => ({
        number,
        name: nameOfSpeaker(number, speakers),
      })),
      summary,
    };
  }

  private async findSummary(
    recordingId: UUID,
    summaryId: UUID | null,
  ): Promise<CitedRecordingSummary> {
    const summary =
      summaryId &&
      (await this.summaries.findOfRecording(recordingId, summaryId));
    if (!summary) {
      throw new RecordingSummaryNotFoundError(String(summaryId));
    }
    return citedRecordingSummary(summary);
  }
}
