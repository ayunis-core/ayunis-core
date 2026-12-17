import type { UUID } from 'crypto';
import type { FromSchema, JSONSchema } from 'json-schema-to-ts';
import { validateToolParams } from 'src/common/validators/tool-params.validator';
import { Tool } from 'src/domain/tools/domain/tool.entity';
import { ToolType } from 'src/domain/tools/domain/value-objects/tool-type.enum';
import {
  type UploadTimeBounds,
  uploadTimeParameters,
  uploadTimeRange,
} from './recording-upload-time';

const MAX_QUERIES = 5;
const MAX_RECORDING_IDS = 50;
export const UUID_PATTERN =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

const recordingSearchToolParameters = {
  type: 'object' as const,
  properties: {
    queries: {
      type: 'array' as const,
      description:
        'One or more semantic search queries, e.g. alternative phrasings or sub-questions. Every query is searched in every readable recording.',
      items: { type: 'string' as const, minLength: 1 },
      minItems: 1,
      maxItems: MAX_QUERIES,
    },
    recordingIds: {
      type: 'array' as const,
      description:
        'Only search these recordings (their recordingId). Omit to search every readable recording.',
      items: { type: 'string' as const },
      minItems: 1,
      maxItems: MAX_RECORDING_IDS,
    },
    ...uploadTimeParameters,
  },
  required: ['queries'],
  additionalProperties: false,
} as const satisfies JSONSchema;

type RecordingSearchToolParameters = FromSchema<
  typeof recordingSearchToolParameters
>;

export interface RecordingSearchParameters extends UploadTimeBounds {
  queries: string[];
  /** Ids that are no UUIDs are left out: they name no recording. */
  recordingIds?: UUID[];
}

/**
 * The chat using the recording tools: a workspace chat also reads that
 * workspace's recordings.
 */
export class RecordingSearchScope {
  constructor(public readonly workspaceId: UUID | null) {}
}

export class RecordingSearchTool extends Tool {
  constructor(public readonly scope: RecordingSearchScope) {
    super({
      name: ToolType.RECORDING_SEARCH,
      description:
        'Search the transcripts and summaries of all meeting recordings the user can read through semantic search. Pass all phrasings or sub-questions as queries in a single call, optionally limited to specific recordings or to recordings uploaded within a time range.',
      descriptionLong: [
        'Use the recording tools BEFORE answering questions about meetings or what was said in them. If the recordings do not contain the answer, say so rather than guessing.',
        'Each result names its recording (recordingId, recordingName, uploadedAt) and where it lies: a time range of the transcript with its speakers, or a summary of the recording. A recording may have several summaries, each written from a template; a summary result names its template. Speakers appear by the name a user gave them, or as "Speaker N" while unnamed.',
        'To search within recordings you already know, pass their recordingId as recordingIds. For what a person said about a topic, list their recordings with recording_list (speaker) and search those. To read what a person said in a meeting, or everything they said, use recording_list_turns instead: the search finds passages by meaning, not by speaker.',
        'Cite every result you use with {{source:<chunkId>|<recording name>}}.',
      ].join(' '),
      parameters: recordingSearchToolParameters,
      type: ToolType.RECORDING_SEARCH,
    });
  }

  validateParams(params: Record<string, unknown>): RecordingSearchParameters {
    const validated = validateToolParams<RecordingSearchToolParameters>(
      this.parameters,
      params,
    );
    return {
      queries: [...validated.queries],
      recordingIds: validated.recordingIds && uuidsIn(validated.recordingIds),
      ...uploadTimeRange(validated),
    };
  }

  get returnsPii(): boolean {
    return true;
  }
}

function uuidsIn(ids: readonly string[]): UUID[] {
  const uuids = ids
    .filter((id) => UUID_PATTERN.test(id))
    .map((id) => id.toLowerCase() as UUID);
  return [...new Set(uuids)];
}
