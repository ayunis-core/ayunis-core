import type { UUID } from 'crypto';

export interface RecordingSummaryJobData {
  /** Absent in jobs queued before a recording could have several summaries. */
  summaryId?: UUID;
  recordingId: UUID;
  runId: UUID;
  orgId: UUID;
  /** Who the run is billed to; `null` for the organization, when that user was deleted. */
  userId: UUID | null;
}

export abstract class RecordingSummaryQueue {
  /** One job per run: enqueuing the same run again adds nothing. */
  abstract enqueue(job: RecordingSummaryJobData): Promise<void>;
}
