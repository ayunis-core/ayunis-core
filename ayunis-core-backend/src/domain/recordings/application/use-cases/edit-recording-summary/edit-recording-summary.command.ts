import type { UUID } from 'crypto';

export class EditRecordingSummaryCommand {
  constructor(
    public readonly recordingId: UUID,
    /** Markdown. */
    public readonly content: string,
  ) {}
}
