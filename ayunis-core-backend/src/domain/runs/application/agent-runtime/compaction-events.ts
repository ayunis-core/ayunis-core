import type { RunEvent } from '@ayunis/agent-runtime';
import type { Logger } from '@nestjs/common';
import type { UUID } from 'crypto';

/**
 * Custom `RunEvent`s of the context compaction hook. Every started event is
 * followed by exactly one finished or failed event. The run-event → stream
 * adapter stores the compaction of a finished event.
 */
export const COMPACTION_STARTED_EVENT = 'thread_compaction_started';
export const COMPACTION_FINISHED_EVENT = 'thread_compaction_finished';
export const COMPACTION_FAILED_EVENT = 'thread_compaction_failed';

export interface FinishedCompaction {
  /** As the model returned it, so in token form in anonymous threads. */
  summary: string;
  lastCompactedMessageId: UUID;
}

/**
 * The run continues with the summary either way; without the stored
 * compaction, the next run compacts again.
 */
export async function persistFinishedCompaction(
  event: RunEvent,
  logger: Logger,
  persist?: (compaction: FinishedCompaction) => Promise<void>,
): Promise<void> {
  if (event.type !== 'custom' || event.name !== COMPACTION_FINISHED_EVENT) {
    return;
  }
  const compaction = event.data as FinishedCompaction;
  try {
    await persist?.(compaction);
  } catch (error) {
    logger.warn(
      {
        lastCompactedMessageId: compaction.lastCompactedMessageId,
        error: error instanceof Error ? error.message : String(error),
      },
      'Failed to store the thread compaction',
    );
  }
}
