import type { ChatClient } from '#/engine/client/chat-client.ts';
import {
  createMemoryChatDraftStorage,
  type ChatDraftStorage,
} from '#/engine/drafts/use-chat-draft.ts';
import { createChatNotices } from '#/engine/notices/chat-notices.ts';
import type { WaitingMessageStorage } from '#/engine/runs/deferred-thread-runs.ts';
import { createChatRunLifecycle } from '#/engine/runs/run-lifecycle.ts';
import { createNewThreads } from '#/engine/start/new-threads.ts';

export interface ChatRuntimeOptions {
  /** Unsent messages by chat; in memory by default, emptied on reset. */
  readonly drafts?: ChatDraftStorage;
  readonly waitingMessages?: WaitingMessageStorage;
}

export type ChatRuntime = ReturnType<typeof createChatRuntime>;

/**
 * Everything a signed-in session of the chat holds: its runs, the new chats
 * being created, its drafts and the notices it raises. Views open and close
 * without ending them; `reset` ends them when the principal changes.
 */
export function createChatRuntime(
  client: ChatClient,
  options: ChatRuntimeOptions = {},
) {
  const runs = createChatRunLifecycle(client.runs, {
    waitingMessages: options.waitingMessages,
  });
  const memoryDrafts = createMemoryChatDraftStorage();
  const drafts = options.drafts ?? memoryDrafts;
  const newThreads = createNewThreads(client, runs);
  return {
    client,
    runs,
    drafts,
    newThreads,
    notices: createChatNotices(),
    reset() {
      newThreads.reset();
      runs.reset();
      if (drafts === memoryDrafts) memoryDrafts.clear();
    },
  };
}
