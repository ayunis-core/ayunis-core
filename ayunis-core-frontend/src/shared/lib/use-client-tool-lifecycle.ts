import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import {
  createClientToolCoordinator,
  createClientToolScope,
  type ClientToolCompletion,
  type ClientToolLifecycleOptions,
  type ClientToolRunEndReason,
} from '@ayunis/run-client';
import { useRuntimeSession } from '@/shared/lib/use-runtime-session';
import type { ChatRunLifecycle } from '@/shared/lib/run-lifecycle';

export function useClientToolLifecycle<Context, Outcome>(
  lifecycle: ChatRunLifecycle,
  options: ClientToolLifecycleOptions<Context, Outcome>,
) {
  const session = useRuntimeSession(lifecycle);
  const { threadId } = options;
  const enabled = options.dispatch !== undefined;
  const contextKey = options.dispatch?.contextKey;
  const coordinator = useMemo(
    () => createClientToolCoordinator<Context, Outcome>(lifecycle),
    [lifecycle],
  );
  const scope = useMemo(
    () => createClientToolScope(threadId, session, enabled),
    // A changed host context creates a new execution scope even on the same thread.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [session, threadId, contextKey, enabled],
  );
  const latest = useRef(options);
  const [completion, setCompletion] = useState<ClientToolCompletion | null>(
    null,
  );
  useLayoutEffect(() => {
    latest.current = options;
  }, [options]);
  useLayoutEffect(
    () => coordinator.mount(scope, latest, setCompletion),
    [coordinator, scope],
  );
  const beginRun = useCallback(
    ({ takesOverStartedRun = false } = {}) => {
      coordinator.beginRun(
        scope,
        latest.current,
        takesOverStartedRun,
        setCompletion,
      );
    },
    [coordinator, scope],
  );
  const runEnded = useCallback(
    (failed: boolean, reason?: ClientToolRunEndReason) => {
      setCompletion(
        coordinator.runEnded(scope, latest.current, { failed, reason }),
      );
    },
    [coordinator, scope],
  );
  useEffect(
    () => coordinator.dispatch(scope, options, completion),
    [coordinator, scope, options, completion],
  );
  return { beginRun, runEnded };
}
