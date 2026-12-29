import type { SequencedMessage } from './endpoints';

/** Tracks the highest `seq` received so redelivered messages are skipped. */
export class SequencedInbox {
  private highestSeq = 0;

  get lastSeq(): number {
    return this.highestSeq;
  }

  /** Returns the entries not seen before, in order, and records them. */
  accept(entries: readonly SequencedMessage[]): SequencedMessage[] {
    const fresh: SequencedMessage[] = [];
    for (const entry of entries) {
      if (entry.seq <= this.highestSeq) continue;
      this.highestSeq = entry.seq;
      fresh.push(entry);
    }
    return fresh;
  }
}

export function toError(error: unknown): Error {
  return error instanceof Error ? error : new Error(String(error));
}

/** Resolves after `ms`, or early when `signal` aborts. Never rejects. */
export function sleep(ms: number, signal: AbortSignal): Promise<void> {
  return new Promise((resolve) => {
    if (signal.aborted) {
      resolve();
      return;
    }
    const done = () => {
      clearTimeout(timer);
      signal.removeEventListener('abort', done);
      resolve();
    };
    const timer = setTimeout(done, ms);
    signal.addEventListener('abort', done, { once: true });
  });
}
