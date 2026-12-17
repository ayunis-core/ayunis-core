import type { UUID } from 'crypto';

export class IndexTranscriptSummaryCommand {
  constructor(
    public readonly sourceId: UUID,
    public readonly orgId: UUID,
    /** Which of the transcript's summaries this is. */
    public readonly summaryId: UUID,
    /** Markdown. */
    public readonly summary: string,
  ) {}
}
