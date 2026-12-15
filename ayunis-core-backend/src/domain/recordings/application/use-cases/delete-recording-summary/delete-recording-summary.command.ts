import type { UUID } from 'crypto';

export class DeleteRecordingSummaryCommand {
  constructor(
    public readonly recordingId: UUID,
    public readonly summaryId: UUID,
  ) {}
}
