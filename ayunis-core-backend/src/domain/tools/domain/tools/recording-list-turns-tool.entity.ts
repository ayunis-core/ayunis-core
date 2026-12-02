import type { UUID } from 'crypto';
import type { FromSchema, JSONSchema } from 'json-schema-to-ts';
import { validateToolParams } from 'src/common/validators/tool-params.validator';
import { Tool } from 'src/domain/tools/domain/tool.entity';
import { ToolType } from 'src/domain/tools/domain/value-objects/tool-type.enum';
import { MAX_NAME_LENGTH, withWord } from './recording-list-tool.entity';
import {
  type RecordingSearchScope,
  UUID_PATTERN,
} from './recording-search-tool.entity';

const recordingListTurnsToolParameters = {
  type: 'object' as const,
  properties: {
    recordingId: {
      type: 'string' as const,
      description: 'The recordingId of the recording, from recording_list.',
    },
    speaker: {
      type: 'string' as const,
      description:
        'Only the turns of a speaker whose name contains every word of this, e.g. "Benner". An unnamed speaker is called "Speaker N". Omit for the whole transcript.',
      minLength: 1,
      maxLength: MAX_NAME_LENGTH,
    },
    fromSeconds: {
      type: 'number' as const,
      description:
        'Only turns starting at or after this second of the recording. Pass the fromSeconds of a cut-off result to continue it; omit to start at the beginning.',
      minimum: 0,
    },
  },
  required: ['recordingId'],
  additionalProperties: false,
} as const satisfies JSONSchema;

type RecordingListTurnsToolParameters = FromSchema<
  typeof recordingListTurnsToolParameters
>;

export interface RecordingListTurnsParameters {
  /** Null for an id that is no UUID: it names no recording. */
  recordingId: UUID | null;
  speaker?: string;
  fromSeconds?: number;
}

/** Lists what was said in one recording `recording_search` searches, turn by turn. */
export class RecordingListTurnsTool extends Tool {
  constructor(public readonly scope: RecordingSearchScope) {
    super({
      name: ToolType.RECORDING_LIST_TURNS,
      description:
        'Read the transcript of one meeting recording turn by turn, in order, optionally only one speaker\'s turns. Each turn has its time range, its speaker\'s name (or "Speaker N" while unnamed), its text and a citable chunkId.',
      descriptionLong: [
        'Use it to answer what a person said in a meeting: find the meeting with recording_list (by name), then call this tool with its recordingId and the person as speaker. For everything a person said, list their recordings with recording_list (by speaker), then call this tool with that speaker for each recording.',
        'The speaker is matched by whole words of the name a user gave them, ignoring case; an unnamed speaker is called "Speaker N", as in the transcript. Without speaker you get the whole transcript.',
        'A long result is cut off: it then says so and gives fromSeconds; call the tool again with the same recordingId and speaker and that fromSeconds to read on.',
        'An unknown or unreadable recordingId gives no turns.',
        'Cite every turn you use with {{source:<chunkId>|<recording name>}}.',
      ].join(' '),
      parameters: recordingListTurnsToolParameters,
      type: ToolType.RECORDING_LIST_TURNS,
    });
  }

  validateParams(
    params: Record<string, unknown>,
  ): RecordingListTurnsParameters {
    const validated = validateToolParams<RecordingListTurnsToolParameters>(
      this.parameters,
      params,
    );
    return {
      recordingId: UUID_PATTERN.test(validated.recordingId)
        ? (validated.recordingId.toLowerCase() as UUID)
        : null,
      ...(validated.speaker !== undefined && {
        speaker: withWord('speaker', validated.speaker),
      }),
      ...(validated.fromSeconds !== undefined && {
        fromSeconds: validated.fromSeconds,
      }),
    };
  }

  get returnsPii(): boolean {
    return true;
  }
}
