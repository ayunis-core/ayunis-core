/** "Ended" covers a finished and a failed compaction alike. */
export type CompactionStatus = 'started' | 'ended';

/** Tells the client whether the chat is compacting; never carries the summary. */
export class RunCompactionStatus {
  constructor(public readonly status: CompactionStatus) {}
}
