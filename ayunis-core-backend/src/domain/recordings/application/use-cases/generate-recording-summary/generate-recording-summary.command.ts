import type { UUID } from 'crypto';

export class GenerateRecordingSummaryCommand {
  constructor(
    public readonly recordingId: UUID,
    public readonly runId: UUID,
  ) {}
}
