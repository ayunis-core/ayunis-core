import { useCallback, useLayoutEffect, useRef, useState } from 'react';
import { useChatRuntime, type ChatCreatedThread } from '#/engine/index.ts';

export interface CreatedThreadReport {
  /** The user sent the first message; the settle starts now. */
  readonly begin: () => void;
  readonly created: (created: ChatCreatedThread) => void;
  /** The start was stopped; the host hears nothing of it. */
  readonly cancel: () => void;
}

/**
 * Reports a created chat once the new chat has settled, so the host opens it
 * after the animation. A report that is due goes out even if the new chat
 * closed in the meantime; stopping the start or ending the session cancels it.
 */
export function useCreatedThreadReport(
  settleMs: number,
  onThreadCreated: ((created: ChatCreatedThread) => void) | undefined,
): CreatedThreadReport {
  const { runs } = useChatRuntime();
  const startedAt = useRef(0);
  const session = useRef<AbortSignal>(undefined);
  const settle = useRef(settleMs);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const report = useRef(onThreadCreated);
  useLayoutEffect(() => {
    report.current = onThreadCreated;
    settle.current = settleMs;
  });
  const cancel = useCallback(() => {
    clearTimeout(timer.current);
    timer.current = undefined;
  }, []);
  const [handle] = useState<CreatedThreadReport>(() => ({
    begin: () => {
      startedAt.current = Date.now();
      session.current = runs.getSessionSignal();
    },
    created: (created) => {
      const send = () => {
        if (!session.current?.aborted) report.current?.(created);
      };
      const due = Math.max(0, startedAt.current + settle.current - Date.now());
      if (due === 0) {
        send();
        return;
      }
      timer.current = setTimeout(() => {
        timer.current = undefined;
        send();
      }, due);
    },
    cancel,
  }));
  return handle;
}
