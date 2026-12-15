import type { UUID } from 'crypto';

export class AddRecordingSummaryCommand {
  constructor(public readonly recordingId: UUID) {}
}
