import type { UUID } from 'crypto';
import { BUILT_IN_RECORDING_TEMPLATE } from 'src/domain/recording-templates/domain/built-in-recording-template';
import type { RecordingSummary } from 'src/domain/recordings/domain/recording-summary.entity';
import type { TranscriptChunkPosition } from 'src/domain/sources/domain/transcript-chunk-position';
import type { ReadableCollectiveOwners } from 'src/iam/teams/application/models/collective-owner.model';

/** A recording is uploaded when it is created, as its page shows. */
export interface UploadTimeRange {
  from?: Date;
  to?: Date;
}

export interface SearchableRecordingFilter {
  userId: UUID;
  owners: ReadableCollectiveOwners;
  /** The workspace of the chat, whose recordings are searched as well. */
  workspaceId: UUID | null;
  uploaded: UploadTimeRange;
  /** Only these recordings, when given; an empty list finds none. */
  recordingIds?: UUID[];
}

/** A readable recording whose transcript is indexed under its audio source. */
export interface SearchableRecording {
  id: UUID;
  name: string;
  uploadedAt: Date;
  audioSourceId: UUID;
}

export interface CitedRecording {
  id: UUID;
  name: string;
  uploadedAt: Date;
}

/** The set of minutes a cited summary chunk is part of. */
export interface CitedRecordingSummary {
  builtInTemplate: boolean;
  /**
   * The name the template had when the minutes were requested; the built-in
   * template's English name, which the UI shows in the user's language.
   */
  templateName: string;
}

export function citedRecordingSummary(
  summary: RecordingSummary,
): CitedRecordingSummary {
  return {
    builtInTemplate: summary.builtInTemplate,
    templateName: summary.template?.name ?? BUILT_IN_RECORDING_TEMPLATE.name,
  };
}

export interface RecordingSearchResult {
  chunkId: UUID;
  /** The chunk's text with its speakers named. */
  content: string;
  recording: CitedRecording;
  position: TranscriptChunkPosition;
  /** Set for a summary chunk. */
  summary: CitedRecordingSummary | null;
  /** The names of a transcript chunk's speakers, by `position.speakerNumbers`. */
  speakers: string[];
  matchedQueries: string[];
}

export interface RecordingList {
  /** Newest first. */
  recordings: CitedRecording[];
  /** Whether more recordings match than are listed. */
  more: boolean;
}

/** A turn of a recording's transcript as the recording tools give it. */
export interface RecordingTurn {
  /** Seconds from the start of the recording. */
  start: number;
  end: number;
  /** The speaker's name, "Speaker N" while unnamed, null without a speaker. */
  speaker: string | null;
  text: string;
  /** The transcript chunk containing the turn, which cites it. */
  chunkId: UUID | null;
}

export interface RecordingTurns {
  recording: CitedRecording;
  /** In time order. */
  turns: RecordingTurn[];
}
