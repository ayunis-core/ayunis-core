import { Injectable } from '@nestjs/common';
import type { UUID } from 'crypto';
import { CountTokensCommand } from 'src/common/token-counter/application/use-cases/count-tokens/count-tokens.command';
import { CountTokensUseCase } from 'src/common/token-counter/application/use-cases/count-tokens/count-tokens.use-case';
import type { InferenceResponse } from 'src/domain/models/application/models/inference-response.model';
import { ResolveRecordingSummaryModelUseCase } from 'src/domain/models/application/use-cases/resolve-recording-summary-model/resolve-recording-summary-model.use-case';
import type { LanguageModel } from 'src/domain/models/domain/models/language.model';
import {
  recordingSpeakers,
  type SuggestedSpeaker,
} from 'src/domain/recordings/application/models/recording-speaker.model';
import { RECORDING_SPEAKER_SUGGESTION_INSTRUCTIONS } from 'src/domain/recordings/application/models/recording-speaker-suggestion-prompt.model';
import {
  recordingSummaryInput,
  recordingSummaryInstructions,
  splitRecordingSummaryTitle,
} from 'src/domain/recordings/application/models/recording-summary-prompt.model';
import type { GeneratedRecordingSummary } from 'src/domain/recordings/application/ports/recording-summary.repository.port';
import {
  RecordingSummaryGenerationFailedError,
  RecordingTranscriptEmptyError,
  RecordingTranscriptTooLongError,
} from 'src/domain/recordings/application/recordings.errors';
import {
  RecordingModelCaller,
  replyTextOf,
  summaryBillingOf,
  type SummaryAttribution,
} from 'src/domain/recordings/application/services/recording-model-caller.service';
import { RecordingSpeakerSuggester } from 'src/domain/recordings/application/services/recording-speaker-suggester.service';
import type { Recording } from 'src/domain/recordings/domain/recording';
import type { CopiedRecordingTemplate } from 'src/domain/recordings/domain/recording-summary.entity';
import { BUILT_IN_RECORDING_TEMPLATE } from 'src/domain/recording-templates/domain/built-in-recording-template';
import { GetSourceTranscriptSegmentsQuery } from 'src/domain/sources/application/use-cases/get-source-transcript-segments/get-source-transcript-segments.query';
import { GetSourceTranscriptSegmentsUseCase } from 'src/domain/sources/application/use-cases/get-source-transcript-segments/get-source-transcript-segments.use-case';
import {
  formatTurn,
  toTranscriptTurns,
  type TranscriptTurn,
} from 'src/domain/transcriptions/domain/transcript-turns';

/** Room the summary itself needs in the model's context window. */
export const SUMMARY_OUTPUT_TOKENS = 4096;

export interface WrittenRecordingSummary {
  summary: GeneratedRecordingSummary;
  /** The speakers the summary was written with suggested names for. */
  suggestedSpeakers: SuggestedSpeaker[];
}

export interface RecordingSummaryWriteOptions {
  suggestSpeakers: boolean;
  /** The copied template the minutes are written from; null for the built-in one. */
  template: CopiedRecordingTemplate | null;
}

function summaryInstructionsOf(
  template: CopiedRecordingTemplate | null,
): string {
  return recordingSummaryInstructions(
    template?.instructions ?? BUILT_IN_RECORDING_TEMPLATE.instructions,
  );
}

/**
 * Writes a recording's summary with the org's summary model, from the fixed
 * rules plus the template's instructions, after a call that suggests names
 * for its speakers when asked to. Both are paid calls billed to the
 * organization and attributed to `attribution` (see `RecordingModelCaller`).
 * A transcript beyond the model's context window is refused before either
 * call.
 */
@Injectable()
export class RecordingSummaryWriter {
  constructor(
    private readonly resolveModel: ResolveRecordingSummaryModelUseCase,
    private readonly transcriptSegments: GetSourceTranscriptSegmentsUseCase,
    private readonly countTokens: CountTokensUseCase,
    private readonly modelCaller: RecordingModelCaller,
    private readonly suggester: RecordingSpeakerSuggester,
  ) {}

  async write(
    recording: Recording,
    audioSourceId: UUID,
    attribution: SummaryAttribution,
    { suggestSpeakers, template }: RecordingSummaryWriteOptions,
  ): Promise<WrittenRecordingSummary> {
    const { model } = await this.resolveModel.execute();
    const instructions = summaryInstructionsOf(template);
    const turns = await this.transcriptTurns(recording, audioSourceId);
    const lines = turns.map(formatTurn);
    const billing = summaryBillingOf(recording.orgId, attribution);
    const recordingName = recording.namePending ? null : recording.name;
    const transcriptInput = recordingSummaryInput(recordingName, lines);
    this.ensureFits(model, instructions, transcriptInput);
    const suggested = suggestSpeakers
      ? await this.suggester.suggest(
          model,
          billing,
          transcriptInput,
          recordingSpeakers(turns, new Map()),
        )
      : [];
    // Whether the transcript is too long is decided before the paid
    // suggestion call: a summary input the named speakers would push beyond
    // the context window is written without them instead of being refused.
    const named = recordingSummaryInput(recordingName, lines, suggested);
    const suggestedSpeakers = this.fits(model, instructions, named)
      ? suggested
      : [];
    const input = suggestedSpeakers.length > 0 ? named : transcriptInput;
    const transcriptTokens = this.inputTokens(instructions, input);
    const response = await this.modelCaller.call(
      model,
      billing,
      instructions,
      input,
    );
    // The cut-off call is already billed. Failing it as too long ends the run
    // at once; a retry would be cut off and billed again.
    if (response.finishReason === 'length') {
      throw new RecordingTranscriptTooLongError({
        transcriptTokens,
        contextWindow: model.contextWindowSize,
      });
    }
    return {
      summary: {
        ...this.summaryOf(response),
        modelId: model.id,
        modelName: model.displayName,
        generatedAt: new Date(),
      },
      suggestedSpeakers,
    };
  }

  private async transcriptTurns(
    recording: Recording,
    audioSourceId: UUID,
  ): Promise<TranscriptTurn[]> {
    const segments = await this.transcriptSegments.execute(
      new GetSourceTranscriptSegmentsQuery(audioSourceId),
    );
    const turns = toTranscriptTurns(segments);
    if (turns.length === 0)
      throw new RecordingTranscriptEmptyError(recording.id);
    return turns;
  }

  private ensureFits(
    model: LanguageModel,
    summaryInstructions: string,
    input: string,
  ): void {
    if (!this.fits(model, summaryInstructions, input)) {
      throw new RecordingTranscriptTooLongError({
        transcriptTokens: this.inputTokens(summaryInstructions, input),
        contextWindow: model.contextWindowSize,
      });
    }
  }

  private fits(
    model: LanguageModel,
    summaryInstructions: string,
    input: string,
  ): boolean {
    return (
      this.inputTokens(summaryInstructions, input) + SUMMARY_OUTPUT_TOKENS <=
      model.contextWindowSize
    );
  }

  // Counted with the longer instructions of the two calls, the summary's
  // including its template, so a check before the suggestion call holds for
  // both; the speaker suggestion needs far less room for its reply than the
  // summary.
  private inputTokens(summaryInstructions: string, input: string): number {
    const instructionTokens = Math.max(
      ...[summaryInstructions, RECORDING_SPEAKER_SUGGESTION_INSTRUCTIONS].map(
        (instructions) =>
          this.countTokens.execute(new CountTokensCommand(instructions)),
      ),
    );
    return (
      instructionTokens +
      this.countTokens.execute(new CountTokensCommand(input))
    );
  }

  private summaryOf(response: InferenceResponse): {
    content: string;
    title: string | null;
  } {
    const { title, summary } = splitRecordingSummaryTitle(
      replyTextOf(response),
    );
    if (!summary) {
      throw new RecordingSummaryGenerationFailedError('empty response');
    }
    return { content: summary, title };
  }
}
