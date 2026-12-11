import { useEffect, useMemo } from 'react';
import { createThreadRunReattachment } from '@ayunis/run-client';
import type { ChatRunLifecycle } from '@/shared/lib/run-lifecycle';

interface ActiveRunSnapshot {
  readonly run?: { readonly cancellable: boolean };
  readonly dataUpdatedAt: number;
  readonly isFetching: boolean;
}
interface ReattachOptions {
  readonly threadId: string;
  readonly isStreaming: boolean;
  readonly attach: () => Promise<void>;
}
export function useThreadRunReattach(
  lifecycle: ChatRunLifecycle,
  { threadId, isStreaming, attach }: ReattachOptions,
  { run, dataUpdatedAt, isFetching }: ActiveRunSnapshot,
) {
  // eslint-disable-next-line react-hooks/exhaustive-deps -- A new runtime must not inherit another runtime's reattachment history.
  const policy = useMemo(() => createThreadRunReattachment(), [lifecycle]);
  const resetAt = lifecycle.getSessionResetAt();
  // Observe the local transition before considering a possibly stale server listing.
  useEffect(
    () => policy.observe(threadId, isStreaming, resetAt),
    [policy, threadId, isStreaming, resetAt],
  );
  useEffect(() => {
    if (
      !policy.shouldAttach({
        threadId,
        sessionResetAt: resetAt,
        streaming: isStreaming,
        locallyActive: lifecycle.isThreadRunActive(threadId),
        stopped: lifecycle.isThreadRunStopped(threadId),
        serverRunActive: run !== undefined,
        dataUpdatedAt,
      })
    )
      return;
    void attach().catch((error: unknown) => {
      console.error('Failed to attach to the run in progress', error);
      policy.attachFailed(threadId, resetAt);
    });
  }, [
    policy,
    threadId,
    isStreaming,
    resetAt,
    lifecycle,
    run,
    dataUpdatedAt,
    attach,
  ]);
  return {
    isRunCancellable: dataUpdatedAt <= resetAt || (run?.cancellable ?? true),
    isCheckingForRun: isFetching && dataUpdatedAt <= resetAt,
  };
}
