import { Injectable, Logger } from '@nestjs/common';
import { CountTokensCommand } from 'src/common/token-counter/application/use-cases/count-tokens/count-tokens.command';
import { CountTokensUseCase } from 'src/common/token-counter/application/use-cases/count-tokens/count-tokens.use-case';
import { HandleUnexpectedErrors } from 'src/common/decorators/handle-unexpected-errors.decorator';
import type {
  RecordingChatContext,
  RecordingChatContextSummary,
} from 'src/domain/recordings/application/models/recording-chat-context.model';
import { citedRecordingSummary } from 'src/domain/recordings/application/models/recording-search.model';
import {
  resolveSpeakerNames,
  speakerName,
  type RecordingSpeaker,
} from 'src/domain/recordings/application/models/recording-speaker.model';
import { RecordingSummaryRepository } from 'src/domain/recordings/application/ports/recording-summary.repository.port';
import { UnexpectedRecordingError } from 'src/domain/recordings/application/recordings.errors';
import { RecordingSpeakersService } from 'src/domain/recordings/application/services/recording-speakers.service';
import { FindCitedRecordingQuery } from 'src/domain/recordings/application/use-cases/find-cited-recording/find-cited-recording.query';
import { FindCitedRecordingUseCase } from 'src/domain/recordings/application/use-cases/find-cited-recording/find-cited-recording.use-case';
import { RecordingSummaryStatus } from 'src/domain/recordings/domain/recording-summary-status.enum';
import type { RecordingSummary } from 'src/domain/recordings/domain/recording-summary.entity';
import { formatTurn } from 'src/domain/transcriptions/domain/transcript-turns';
import { GetRecordingChatContextQuery } from './get-recording-chat-context.query';

/**
 * The minutes and transcript of the recording a chat is about, with its
 * speakers named, under the same conditions as citing it in that chat.
 * Throws `RecordingNotFoundError` otherwise.
 */
@Injectable()
export class GetRecordingChatContextUseCase {
  private readonly logger = new Logger(GetRecordingChatContextUseCase.name);

  constructor(
    private readonly findCitedRecording: FindCitedRecordingUseCase,
    private readonly summaries: RecordingSummaryRepository,
    private readonly speakers: RecordingSpeakersService,
    private readonly countTokens: CountTokensUseCase,
  ) {}

  @HandleUnexpectedErrors(UnexpectedRecordingError)
  async execute(
    query: GetRecordingChatContextQuery,
  ): Promise<RecordingChatContext> {
    const { recordingId, workspaceId, transcriptTokenBudget } = query;
    this.logger.log({ recordingId }, 'Reading recording chat context');
    const recording = await this.findCitedRecording.execute(
      new FindCitedRecordingQuery(recordingId, workspaceId),
    );
    const [summaries, transcript] = await Promise.all([
      this.summaries.findByRecordingId(recordingId),
      this.speakers.transcriptOf(recordingId),
    ]);
    const lines = transcript.turns.map((turn) =>
      resolveSpeakerNames(formatTurn(turn), transcript.speakers),
    );
    const transcriptOmitted =
      lines.length > 0 &&
      this.countTokens.execute(new CountTokensCommand(lines.join('\n'))) >
        transcriptTokenBudget;
    return {
      name: recording.name,
      uploadedAt: recording.uploadedAt,
      summaries: generatedSummaries(summaries, transcript.speakers),
      transcriptLines: transcriptOmitted ? [] : lines,
      transcriptOmitted,
      namedSpeakers: transcript.speakers.flatMap(
        ({ number, name, suggested }) =>
          name === null
            ? []
            : [
                {
                  label: `Speaker ${number}`,
                  name: speakerName(number, transcript.speakers),
                  suggested,
                },
              ],
      ),
    };
  }
}

function generatedSummaries(
  summaries: RecordingSummary[],
  speakers: RecordingSpeaker[],
): RecordingChatContextSummary[] {
  return summaries.flatMap((summary) =>
    summary.status === RecordingSummaryStatus.READY && summary.content
      ? [
          {
            templateName: citedRecordingSummary(summary).templateName,
            content: resolveSpeakerNames(summary.content, speakers),
          },
        ]
      : [],
  );
}
