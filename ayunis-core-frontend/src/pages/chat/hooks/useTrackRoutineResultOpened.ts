import { useEffect, useRef } from 'react';
import type { Thread } from '@/pages/chat/model/openapi';
import { trackOpenPanelEvent } from '@/shared/lib/openpanel-events';

/** Counts a routine's result once per thread while the chat page stays mounted. */
export function useTrackRoutineResultOpened(
  thread: Pick<Thread, 'id' | 'origin'>,
): void {
  const trackedThreadIds = useRef(new Set<string>());
  const isRoutineResult = thread.origin.kind === 'routine';

  useEffect(() => {
    if (!isRoutineResult || trackedThreadIds.current.has(thread.id)) return;
    trackedThreadIds.current.add(thread.id);
    trackOpenPanelEvent('routine_result_opened');
  }, [thread.id, isRoutineResult]);
}
