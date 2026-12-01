import { Injectable, Logger } from '@nestjs/common';
import type { UUID } from 'crypto';
import { CountTokensCommand } from 'src/common/token-counter/application/use-cases/count-tokens/count-tokens.command';
import { CountTokensUseCase } from 'src/common/token-counter/application/use-cases/count-tokens/count-tokens.use-case';
import { HandleUnexpectedErrors } from 'src/common/decorators/handle-unexpected-errors.decorator';
import type { RecordingChatContext } from 'src/domain/recordings/application/models/recording-chat-context';
import { RecordingRepository } from 'src/domain/recordings/application/ports/recording.repository';
import { RecordingSummaryRepository } from 'src/domain/recordings/application/ports/recording-summary.repository';
import { UnexpectedRecordingError } from 'src/domain/recordings/application/recordings.errors';
import { FindCitedRecordingQuery } from 'src/domain/recordings/application/use-cases/find-cited-recording/find-cited-recording.query';
import { FindCitedRecordingUseCase } from 'src/domain/recordings/application/use-cases/find-cited-recording/find-cited-recording.use-case';
import { RecordingSummaryStatus } from 'src/domain/recordings/domain/recording-summary-status.enum';
import { GetSourceTranscriptSegmentsQuery } from 'src/domain/sources/application/use-cases/get-source-transcript-segments/get-source-transcript-segments.query';
import { GetSourceTranscriptSegmentsUseCase } from 'src/domain/sources/application/use-cases/get-source-transcript-segments/get-source-transcript-segments.use-case';
import {
  formatTurn,
  toTranscriptTurns,
} from 'src/domain/transcriptions/domain/transcript-turns';
import { GetRecordingChatContextQuery } from './get-recording-chat-context.query';

/**
 * The summary and transcript of the recording a chat is about, under the
 * same conditions as citing it in that chat. Throws `RecordingNotFoundError`
 * otherwise.
 */
@Injectable()
export class GetRecordingChatContextUseCase {
  private readonly logger = new Logger(GetRecordingChatContextUseCase.name);

  constructor(
    private readonly findCitedRecording: FindCitedRecordingUseCase,
    private readonly recordings: RecordingRepository,
    private readonly summaries: RecordingSummaryRepository,
    private readonly getSegments: GetSourceTranscriptSegmentsUseCase,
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
    const [summary, lines] = await Promise.all([
      this.summaries.findByRecordingId(recordingId),
      this.transcriptLines(recordingId),
    ]);
    const transcriptOmitted =
      lines.length > 0 &&
      this.countTokens.execute(new CountTokensCommand(lines.join('\n'))) >
        transcriptTokenBudget;
    return {
      name: recording.name,
      uploadedAt: recording.uploadedAt,
      summary:
        summary?.status === RecordingSummaryStatus.READY
          ? summary.content
          : null,
      transcriptLines: transcriptOmitted ? [] : lines,
      transcriptOmitted,
    };
  }

  private async transcriptLines(recordingId: UUID): Promise<string[]> {
    const audio = (await this.recordings.findAudio([recordingId])).get(
      recordingId,
    );
    if (!audio) return [];
    const segments = await this.getSegments.execute(
      new GetSourceTranscriptSegmentsQuery(audio.sourceId),
    );
    return toTranscriptTurns(segments).map(formatTurn);
  }
}
