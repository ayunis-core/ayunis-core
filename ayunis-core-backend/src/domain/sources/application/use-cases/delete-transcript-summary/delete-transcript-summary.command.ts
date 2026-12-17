import type { UUID } from 'crypto';

export class DeleteTranscriptSummaryCommand {
  constructor(
    public readonly sourceId: UUID,
    /** Which of the transcript's summaries goes. */
    public readonly summaryId: UUID,
  ) {}
}
