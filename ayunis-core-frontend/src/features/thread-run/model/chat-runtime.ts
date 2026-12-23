import { createChatRuntime } from '@ayunis/chat/engine';
import { userChatClient } from '@/features/chat-surface';
import { readChatDraft, writeChatDraft } from '@/shared/lib/chat-draft-storage';
import {
  clearWaitingMessage,
  clearWaitingMessages,
  takeWaitingMessage,
  writeWaitingMessage,
} from '@/shared/lib/waiting-message-storage';

/** The signed-in session's chat: its runs, new chats and drafts. */
export const chatRuntime = createChatRuntime(userChatClient, {
  drafts: { read: readChatDraft, write: writeChatDraft },
  waitingMessages: {
    write: writeWaitingMessage,
    clear: clearWaitingMessage,
    take: takeWaitingMessage,
    clearAll: clearWaitingMessages,
  },
});

export const {
  abortActiveThreadRun,
  forgetStoppedThreadRunsExcept,
  getActiveThreadRunIds,
  isThreadRunActive,
  isThreadRunStopped,
  markThreadRunStopped,
  registerActiveThreadRun,
  subscribeToActiveThreadRuns,
  unmarkThreadRunStopped,
  unregisterActiveThreadRun,
} = chatRuntime.runs;
