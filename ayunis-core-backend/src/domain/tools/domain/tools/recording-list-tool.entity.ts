import type { FromSchema, JSONSchema } from 'json-schema-to-ts';
import { validateToolParams } from 'src/common/validators/tool-params.validator';
import { Tool } from 'src/domain/tools/domain/tool.entity';
import { ToolType } from 'src/domain/tools/domain/value-objects/tool-type.enum';
import type { RecordingSearchScope } from './recording-search-tool.entity';
import {
  type UploadTimeBounds,
  uploadTimeParameters,
  uploadTimeRange,
} from './recording-upload-time';

export const RECORDING_LIST_LIMIT = 50;
export const MAX_NAME_LENGTH = 200;
const WORD = /[\p{L}\p{N}]/u;

const recordingListToolParameters = {
  type: 'object' as const,
  properties: {
    name: {
      type: 'string' as const,
      description:
        'Only recordings whose name contains every word of this, e.g. "Gemeinderat März".',
      minLength: 1,
      maxLength: MAX_NAME_LENGTH,
    },
    speaker: {
      type: 'string' as const,
      description:
        'Only recordings with a speaker whose name contains every word of this, e.g. "Benner". An unnamed speaker is called "Speaker N".',
      minLength: 1,
      maxLength: MAX_NAME_LENGTH,
    },
    ...uploadTimeParameters,
  },
  additionalProperties: false,
} as const satisfies JSONSchema;

type RecordingListToolParameters = FromSchema<
  typeof recordingListToolParameters
>;

export interface RecordingListParameters extends UploadTimeBounds {
  name?: string;
  speaker?: string;
}

/** Lists the recordings `recording_search` searches, found by name, speaker and upload time. */
export class RecordingListTool extends Tool {
  constructor(public readonly scope: RecordingSearchScope) {
    super({
      name: ToolType.RECORDING_LIST,
      description: `List the meeting recordings the user can read, newest first, with their recordingId, name and upload time, optionally only those with a name or a speaker or uploaded within a time range. Lists at most ${RECORDING_LIST_LIMIT} and says when more match.`,
      descriptionLong: [
        'Names are matched by whole words, ignoring case: every word you pass must be a word of the name, so "Benner" finds "Daniel Benner" but "Dan" does not.',
        'Speakers are matched by the name a user gave them; an unnamed speaker is called "Speaker N", as in the transcript.',
        "Use it to find the recordings for the other recording tools: for what a person said in a meeting, list the meeting by name, then read that person's turns with recording_list_turns (recordingId, speaker); for everything a person said, list their recordings by speaker, then call recording_list_turns with that speaker for each of them; for what a person said about a topic, list their recordings by speaker, then search them with recording_search (queries, recordingIds).",
      ].join(' '),
      parameters: recordingListToolParameters,
      type: ToolType.RECORDING_LIST,
    });
  }

  validateParams(params: Record<string, unknown>): RecordingListParameters {
    const validated = validateToolParams<RecordingListToolParameters>(
      this.parameters,
      params,
    );
    return {
      name: withWord('name', validated.name),
      speaker: withWord('speaker', validated.speaker),
      ...uploadTimeRange(validated),
    };
  }

  get returnsPii(): boolean {
    return true;
  }
}

// A filter without a word would match every name.
export function withWord(
  name: string,
  value: string | undefined,
): string | undefined {
  if (value !== undefined && !WORD.test(value)) {
    throw new Error(`'${name}' must contain a letter or digit`);
  }
  return value;
}
