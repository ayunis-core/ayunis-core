import type { UUID } from 'crypto';
import type { TranscriptChunkPosition } from 'src/domain/sources/domain/transcript-chunk-position';

export class FindCitedRecordingContentQuery {
  constructor(
    public readonly recordingId: UUID,
    /** The workspace of the chat citing it, if any. */
    public readonly workspaceId: UUID | null,
    /** The cited text of the recording's transcript or summary. */
    public readonly content: string,
    /** Where the cited text lies in the recording. */
    public readonly position: TranscriptChunkPosition,
  ) {}
}
