import { useEffect, useRef, useSyncExternalStore } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { getThreadsControllerFindOneQueryKey } from '@ayunis/api-client/endpoints';
import type { ChatRunLifecycle } from '#/shared/lib/run-lifecycle.ts';
import {
  sourceImportSteps,
  type SourceProcessingTimelineStep,
} from '#/widgets/timeline/index.ts';
import { useSourceProcessingProgress } from '#/screens/conversation/api/use-conversation-thread.ts';

/**
 * The progress of the files the thread's run waits for before its next model
 * call. Once the wait ends, the thread is loaded again for their new status.
 */
export function useSourceImport(
  lifecycle: ChatRunLifecycle,
  threadId: string,
): SourceProcessingTimelineStep[] | undefined {
  const sources = useSyncExternalStore(
    lifecycle.subscribeToSourceImports,
    lifecycle.getSourceImports,
    lifecycle.getSourceImports,
  ).get(threadId);
  const importing = sources !== undefined;
  const progress = useSourceProcessingProgress(threadId, importing);
  useRefreshAfterImport(threadId, importing);
  return sources && sourceImportSteps(sources, progress.data);
}

function useRefreshAfterImport(threadId: string, importing: boolean) {
  const queryClient = useQueryClient();
  const wasImporting = useRef(importing);
  useEffect(() => {
    if (wasImporting.current && !importing) {
      void queryClient.invalidateQueries({
        queryKey: getThreadsControllerFindOneQueryKey(threadId),
      });
    }
    wasImporting.current = importing;
  }, [importing, queryClient, threadId]);
}
