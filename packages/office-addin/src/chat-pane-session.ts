import { useEffect, useEffectEvent, useState } from 'react';
import { QueryClient } from '@tanstack/react-query';
import { useChatRuntime, type ChatRuntime } from '@ayunis/chat/engine';
import type { OfficeAddinSession } from './session';

/** The pane's cache, on top of the session's chat runtime. */
export function createChatPaneSession(runtime: ChatRuntime) {
  const { client } = runtime;
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false, refetchOnWindowFocus: false } },
  });
  return {
    queryClient,
    runtime,
    reset() {
      runtime.reset();
      queryClient.clear();
    },
    refreshThread(this: void, threadId: string) {
      for (const queryKey of [
        client.keys.thread(threadId),
        client.keys.threads(),
        client.keys.activeRuns(),
      ]) {
        void queryClient.invalidateQueries({ queryKey });
      }
    },
  };
}

export type ChatPaneSession = ReturnType<typeof createChatPaneSession>;

/**
 * The pane's session on the surrounding chat runtime. When the Office
 * session ends, it drops the principal's runs, drafts and cache and tells
 * the app once; closing the pane drops them too.
 */
export function useChatPaneSession(
  session: Pick<OfficeAddinSession, 'onEnd'>,
  onSessionEnd?: () => void,
): ChatPaneSession {
  const runtime = useChatRuntime();
  const [pane] = useState(() => createChatPaneSession(runtime));
  const { onEnd } = session;
  const end = useEffectEvent(() => {
    pane.reset();
    onSessionEnd?.();
  });
  useEffect(() => onEnd(() => end()), [onEnd]);
  useEffect(() => () => pane.reset(), [pane]);
  return pane;
}
