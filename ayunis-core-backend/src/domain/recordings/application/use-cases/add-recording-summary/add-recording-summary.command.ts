import type { UUID } from 'crypto';

export class AddRecordingSummaryCommand {
  constructor(
    public readonly recordingId: UUID,
    /** A readable template, or the built-in template's reserved id. */
    public readonly templateId: UUID,
  ) {}
}
