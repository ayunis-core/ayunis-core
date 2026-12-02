import type { UUID } from 'crypto';
import type { TranscriptChunkPosition } from 'src/domain/sources/application/util/transcript-chunks';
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

export interface RecordingSearchResult {
  chunkId: UUID;
  /** The chunk's text with its speakers named. */
  content: string;
  recording: CitedRecording;
  position: TranscriptChunkPosition;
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
