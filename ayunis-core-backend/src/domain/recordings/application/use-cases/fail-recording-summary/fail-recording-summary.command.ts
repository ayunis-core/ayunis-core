import type { UUID } from 'crypto';

export class FailRecordingSummaryCommand {
  constructor(
    public readonly runId: UUID,
    /** Absent in jobs queued before a recording could have several summaries. */
    public readonly summaryId: UUID | undefined,
    /** What ended the run's last attempt. */
    public readonly error: unknown,
  ) {}
}
