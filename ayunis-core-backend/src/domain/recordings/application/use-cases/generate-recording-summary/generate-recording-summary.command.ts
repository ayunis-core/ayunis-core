import type { UUID } from 'crypto';

export class GenerateRecordingSummaryCommand {
  constructor(
    public readonly runId: UUID,
    /** Absent in jobs queued before a recording could have several summaries. */
    public readonly summaryId: UUID | undefined,
  ) {}
}
