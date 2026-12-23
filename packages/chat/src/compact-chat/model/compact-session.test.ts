import { getThreadsControllerFindOneQueryKey } from '@ayunis/api-client/endpoints';
import { expect, it } from 'vitest';
import { createUserChatClient } from '#/user-client/create-user-chat-client.ts';
import { createCompactSession } from './compact-session.ts';

it('drops cached thread data, unsent drafts, and pending submissions on session reset', () => {
  const session = createCompactSession(createUserChatClient());
  const threadId = 'previous-thread';
  const threadKey = getThreadsControllerFindOneQueryKey(threadId);
  const signal = session.lifecycle.getSessionSignal();

  session.queryClient.setQueryData(threadKey, { id: threadId });
  session.drafts.write(threadId, 'unsent text');
  session.lifecycle.startSubmission(threadId, { text: 'sending text' });

  session.reset();

  expect(signal.aborted).toBe(true);
  expect(session.lifecycle.getPendingSubmission(threadId)).toBeNull();
  expect(session.queryClient.getQueryData(threadKey)).toBeUndefined();
  expect(session.drafts.read(threadId)).toBe('');
});
