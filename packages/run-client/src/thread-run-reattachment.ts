interface ThreadRunState {
  threadId: string;
  sessionResetAt: number;
  wasStreaming: boolean;
  localRunEndedAt: number;
  attachFailed: boolean;
}
export interface RunReattachmentSnapshot {
  readonly threadId: string;
  readonly sessionResetAt: number;
  readonly streaming: boolean;
  readonly locallyActive: boolean;
  readonly stopped: boolean;
  readonly serverRunActive: boolean;
  readonly dataUpdatedAt: number;
}

export function createThreadRunReattachment() {
  let state: ThreadRunState | undefined;
  function stateFor(
    threadId: string,
    streaming: boolean,
    sessionResetAt: number,
  ) {
    if (
      state?.threadId !== threadId ||
      state.sessionResetAt !== sessionResetAt
    ) {
      state = {
        threadId,
        sessionResetAt,
        wasStreaming: streaming,
        localRunEndedAt: 0,
        attachFailed: false,
      };
    }
    return state;
  }
  return {
    observe(
      threadId: string,
      streaming: boolean,
      resetAt: number,
      now = Date.now(),
    ) {
      const current = stateFor(threadId, streaming, resetAt);
      if (current.wasStreaming && !streaming) current.localRunEndedAt = now;
      current.wasStreaming = streaming;
    },
    shouldAttach(snapshot: RunReattachmentSnapshot): boolean {
      return shouldAttachRun(
        stateFor(
          snapshot.threadId,
          snapshot.streaming,
          snapshot.sessionResetAt,
        ),
        snapshot,
      );
    },
    attachFailed(threadId: string, resetAt: number) {
      if (state?.threadId === threadId && state.sessionResetAt === resetAt)
        state.attachFailed = true;
    },
  };
}

function shouldAttachRun(
  current: ThreadRunState,
  snapshot: RunReattachmentSnapshot,
): boolean {
  if (
    !snapshot.serverRunActive ||
    snapshot.dataUpdatedAt <= current.sessionResetAt
  ) {
    current.attachFailed = false;
    return false;
  }
  return (
    !snapshot.streaming &&
    !snapshot.locallyActive &&
    !current.attachFailed &&
    !snapshot.stopped &&
    snapshot.dataUpdatedAt > current.localRunEndedAt
  );
}
