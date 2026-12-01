import type { UUID } from 'crypto';

export class GetRecordingChatContextQuery {
  constructor(
    public readonly recordingId: UUID,
    /** The workspace of the chat, if any. */
    public readonly workspaceId: UUID | null,
    /** The most tokens the transcript may take; a longer one is left out. */
    public readonly transcriptTokenBudget: number,
  ) {}
}
