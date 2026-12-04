import { Injectable, Logger } from '@nestjs/common';
import type { LanguageModel } from 'src/domain/models/domain/models/language.model';
import type {
  RecordingSpeaker,
  SuggestedSpeaker,
} from 'src/domain/recordings/application/models/recording-speaker';
import {
  parseSpeakerSuggestions,
  RECORDING_SPEAKER_SUGGESTION_INSTRUCTIONS,
} from 'src/domain/recordings/application/models/recording-speaker-suggestion-prompt';
import {
  RecordingModelCaller,
  replyTextOf,
} from 'src/domain/recordings/application/services/recording-model-caller.service';
import type { InferencePrincipal } from 'src/iam/quotas/application/services/inference-admission-guard.service';

/**
 * Suggests names for the speakers of a transcript in a call of its own,
 * billed like the summary. Best effort: when the call is refused or fails, or
 * its reply is cut off or unusable, there are no suggestions, and the summary
 * goes ahead without them.
 */
@Injectable()
export class RecordingSpeakerSuggester {
  private readonly logger = new Logger(RecordingSpeakerSuggester.name);

  constructor(private readonly modelCaller: RecordingModelCaller) {}

  /** The given speakers the transcript names, each with its suggested name. */
  async suggest(
    model: LanguageModel,
    billed: InferencePrincipal,
    input: string,
    speakers: RecordingSpeaker[],
  ): Promise<SuggestedSpeaker[]> {
    if (speakers.length === 0) return [];
    try {
      const response = await this.modelCaller.call(
        model,
        billed,
        RECORDING_SPEAKER_SUGGESTION_INSTRUCTIONS,
        input,
      );
      if (response.finishReason === 'length') return [];
      const names = parseSpeakerSuggestions(
        replyTextOf(response),
        new Set(speakers.map(({ number }) => number)),
      );
      return speakers.flatMap((speaker): SuggestedSpeaker[] => {
        const name = names.get(speaker.number);
        return name ? [{ ...speaker, name, suggested: true }] : [];
      });
    } catch (error) {
      this.logger.warn(
        { orgId: billed.orgId, err: error as Error },
        'Speaker names could not be suggested',
      );
      return [];
    }
  }
}
