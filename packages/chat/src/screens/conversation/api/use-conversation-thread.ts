import { useEffect, useMemo } from 'react';
import { useQuery } from '@tanstack/react-query';
import type { GetThreadResponseDto } from '@ayunis/api-client/schemas';
import {
  isSourcePending,
  useProcessingPollInterval,
} from '#/screens/conversation/lib/processing-poll.ts';
import type { ChatActiveRunSnapshot } from '#/shared/config/chat-conversation-config.ts';
import type { ChatRunLifecycle } from '#/shared/lib/run-lifecycle.ts';
import { useChatClient } from '#/shared/api/chat-client-context.tsx';

/** Runs, including routine executions, start and end without this view. */
const POLL_WHILE_RUNNING_MS = 3_000;
const POLL_WHILE_IDLE_MS = 30_000;

export function hasProcessingSource(thread: GetThreadResponseDto): boolean {
  return thread.sources.some(({ status }) => status === 'processing');
}

/**
 * The chat as stored, refetched while a file is processing. Polling stops
 * while an answer streams, since it can replace local output with stale text.
 */
export function useConversationThread(threadId: string, isStreaming: boolean) {
  const pollInterval = useProcessingPollInterval(threadId);
  const client = useChatClient();
  return useQuery({
    queryKey: client.keys.thread(threadId),
    queryFn: ({ signal }) => client.threads.get(threadId, signal),
    staleTime: 0,
    // A re-index is polled for but, unlike processing, does not hold up sending.
    refetchInterval: (query) =>
      pollInterval(
        !isStreaming &&
          (query.state.data?.sources.some(isSourcePending) ?? false),
      ),
  });
}

/** The server's runs in progress, so a chat opened mid-run follows its run. */
export function useActiveRun(
  lifecycle: ChatRunLifecycle,
  threadId: string,
): ChatActiveRunSnapshot {
  const client = useChatClient();
  const { data, dataUpdatedAt, isFetching } = useQuery({
    queryKey: client.keys.activeRuns(),
    queryFn: ({ signal }) => client.runs.active(signal),
    staleTime: 0,
    refetchInterval: (query) =>
      (query.state.data?.length ?? 0) > 0
        ? POLL_WHILE_RUNNING_MS
        : POLL_WHILE_IDLE_MS,
  });
  const run = useMemo(
    () => data?.find((active) => active.threadId === threadId),
    [data, threadId],
  );
  useEffect(() => {
    if (data) {
      lifecycle.forgetStoppedThreadRunsExcept(
        new Set(data.map((active) => active.threadId)),
      );
    }
  }, [data, lifecycle]);
  return { run, dataUpdatedAt, isFetching };
}

export function useSourceProcessingProgress(
  threadId: string,
  processing: boolean,
) {
  const client = useChatClient();
  return useQuery({
    queryKey: client.keys.processingProgress(threadId),
    queryFn: () => client.sources.processingProgress(threadId),
    enabled: processing,
    refetchInterval: processing ? 1500 : false,
  });
}
