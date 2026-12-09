import type { RunEndpoints } from './run-endpoints';

export function stopRun(
  threadId: string,
  cancel: RunEndpoints['cancel'],
  stopped: {
    markThreadRunStopped: (threadId: string) => symbol;
    unmarkThreadRunStopped: (threadId: string, stop: symbol) => void;
  },
  abortActiveThreadRun: (threadId: string) => void,
): void {
  if (cancel) {
    const stop = stopped.markThreadRunStopped(threadId);
    cancel(threadId).catch((error: unknown) => {
      console.error('Failed to cancel run', error);
      stopped.unmarkThreadRunStopped(threadId, stop);
    });
  }
  abortActiveThreadRun(threadId);
}
