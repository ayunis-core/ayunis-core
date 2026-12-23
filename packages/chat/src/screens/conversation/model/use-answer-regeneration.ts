import { useCallback, useLayoutEffect, useRef } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import type { useChatThreadState } from '#/shared/lib/use-chat-thread-state.ts';
import { dropCachedMessages } from '#/screens/conversation/api/drop-cached-messages.ts';
import { lastAnswerIds } from '#/screens/conversation/lib/last-answer.ts';
import { useChatClient } from '#/shared/api/chat-client-context.tsx';

interface AnswerRegenerationOptions {
  readonly threadId: string;
  readonly state: ReturnType<typeof useChatThreadState>;
  readonly isBusy: () => boolean;
  readonly beginRun: () => void;
  readonly regenerateAnswer: () => Promise<void>;
}

/**
 * Replaces the last answer with a new one. The old answer leaves the chat at
 * once; once the run ended the stored chat is read again, so an answer the
 * server kept (a refused or stopped request) comes back. The callback keeps
 * its identity, so the memoized answers receiving it do not re-render.
 */
export function useAnswerRegeneration(options: AnswerRegenerationOptions) {
  const queryClient = useQueryClient();
  const client = useChatClient();
  async function regenerate() {
    const { threadId, state } = options;
    if (options.isBusy()) return;
    const answer = lastAnswerIds(state.messages);
    if (answer.size === 0) return;
    options.beginRun();
    state.setMessages((messages) =>
      messages.filter(({ id }) => !answer.has(id)),
    );
    const queryKey = client.keys.thread(threadId);
    dropCachedMessages(queryClient, queryKey, answer);
    await options.regenerateAnswer();
    await queryClient.invalidateQueries({ queryKey, exact: true });
  }
  const latest = useRef(regenerate);
  useLayoutEffect(() => {
    latest.current = regenerate;
  });
  return useCallback(() => void latest.current(), []);
}
