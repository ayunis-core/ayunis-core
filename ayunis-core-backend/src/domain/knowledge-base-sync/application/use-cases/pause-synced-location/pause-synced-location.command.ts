import type { UUID } from 'crypto';

export class PauseSyncedLocationCommand {
  constructor(
    public readonly params: {
      locationId: UUID;
      /** What the job failed with: a provider's failure or a credit refusal. */
      error: unknown;
      /** The outage pauses the failed job took before. */
      pausesMade: number;
      /** The replacement the failed job was processing, if any. */
      processingSourceId?: UUID;
    },
  ) {}
}
