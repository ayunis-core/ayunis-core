import type { UUID } from 'crypto';
import type { FromSchema, JSONSchema } from 'json-schema-to-ts';
import { validateToolParams } from 'src/common/validators/tool-params.validator';
import { Tool } from 'src/domain/tools/domain/tool.entity';
import { ToolType } from 'src/domain/tools/domain/value-objects/tool-type.enum';

const MAX_QUERIES = 5;
const MAX_RECORDING_IDS = 50;
const UUID_PATTERN =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

// No `format: 'date-time'`: strict-mode providers reject it, so the times are
// checked in validateParams.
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
    uploadedFrom: {
      type: 'string' as const,
      description:
        'Only recordings uploaded at or after this ISO 8601 date-time, e.g. 2026-03-01T00:00:00+01:00. Omit unless the user asks about a time.',
    },
    uploadedTo: {
      type: 'string' as const,
      description:
        'Only recordings uploaded at or before this ISO 8601 date-time, e.g. 2026-03-31T23:59:59+02:00. Omit unless the user asks about a time.',
    },
  },
  required: ['queries'],
  additionalProperties: false,
} as const satisfies JSONSchema;

type RecordingSearchToolParameters = FromSchema<
  typeof recordingSearchToolParameters
>;

export interface RecordingSearchParameters {
  queries: string[];
  /** Ids that are no UUIDs are left out: they name no recording. */
  recordingIds?: UUID[];
  uploadedFrom?: Date;
  uploadedTo?: Date;
}

/** The chat searching: a workspace chat also searches that workspace's recordings. */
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
        'Search the recordings BEFORE answering questions about meetings or what was said in them. If the recordings do not contain the answer, say so rather than guessing.',
        'Each result names its recording (recordingId, recordingName, uploadedAt) and where it lies: a time range of the transcript with its speakers, or the summary of the recording. Speakers appear by the name a user gave them, or as "Speaker N" while unnamed.',
        'To search within recordings you already know, pass their recordingId as recordingIds.',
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
    const uploadedFrom = parseTime('uploadedFrom', validated.uploadedFrom);
    const uploadedTo = endOfDateOnly(
      validated.uploadedTo,
      parseTime('uploadedTo', validated.uploadedTo),
    );
    if (uploadedFrom && uploadedTo && uploadedFrom > uploadedTo) {
      throw new Error("'uploadedFrom' must not be after 'uploadedTo'");
    }
    return {
      queries: [...validated.queries],
      recordingIds: validated.recordingIds && uuidsIn(validated.recordingIds),
      uploadedFrom,
      uploadedTo,
    };
  }

  get returnsPii(): boolean {
    return true;
  }
}

const DATE_ONLY = /^\d{4}-\d{2}-\d{2}$/;

function uuidsIn(ids: readonly string[]): UUID[] {
  const uuids = ids
    .filter((id) => UUID_PATTERN.test(id))
    .map((id) => id.toLowerCase() as UUID);
  return [...new Set(uuids)];
}

// A date without a time parses as midnight UTC; as an upper bound it means
// the whole day, so it ends at the day's last millisecond.
function endOfDateOnly(
  value: string | undefined,
  time: Date | undefined,
): Date | undefined {
  if (!time || !value || !DATE_ONLY.test(value)) return time;
  return new Date(time.getTime() + 24 * 60 * 60 * 1000 - 1);
}

function parseTime(name: string, value: string | undefined): Date | undefined {
  if (value === undefined) return undefined;
  const time = new Date(value);
  if (Number.isNaN(time.getTime())) {
    throw new Error(
      `'${name}' must be a valid ISO 8601 date-time (e.g. 2026-03-01T00:00:00Z), received '${value}'`,
    );
  }
  return time;
}
