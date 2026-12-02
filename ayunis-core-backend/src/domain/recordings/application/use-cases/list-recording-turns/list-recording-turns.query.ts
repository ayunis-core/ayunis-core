import type { UUID } from 'crypto';

export class ListRecordingTurnsQuery {
  constructor(
    /** The workspace of the chat listing, if any. */
    public readonly workspaceId: UUID | null,
    public readonly recordingId: UUID,
    public readonly filter: {
      /** Words of a speaker's name, or "Speaker N" for an unnamed speaker. */
      speaker?: string;
      /** Only turns starting at or after this second. */
      fromSeconds?: number;
    },
  ) {}
}
