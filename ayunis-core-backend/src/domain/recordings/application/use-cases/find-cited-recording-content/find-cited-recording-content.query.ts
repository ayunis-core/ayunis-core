import type { UUID } from 'crypto';

export class FindCitedRecordingContentQuery {
  constructor(
    public readonly recordingId: UUID,
    /** The workspace of the chat citing it, if any. */
    public readonly workspaceId: UUID | null,
    /** The cited text of the recording's transcript or summary. */
    public readonly content: string,
    /** The speakers of the cited transcript lines, by number. */
    public readonly speakerNumbers: number[],
  ) {}
}
