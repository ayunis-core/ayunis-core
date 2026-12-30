import { getThreadsControllerFindOneQueryKey } from '@ayunis/api-client/endpoints';
import { expect, it } from 'vitest';
import { createChatRuntime } from '#/engine/index.ts';
import { createUserChatClient } from '#/user-client/create-user-chat-client.ts';
import { createCompactSession } from './compact-session.ts';

it('drops cached thread data, unsent drafts, and pending submissions on session reset', () => {
  const session = createCompactSession(
    createChatRuntime(createUserChatClient()),
  );
  const { runs, drafts } = session.runtime;
  const threadId = 'previous-thread';
  const threadKey = getThreadsControllerFindOneQueryKey(threadId);
  const signal = runs.getSessionSignal();

  session.queryClient.setQueryData(threadKey, { id: threadId });
  drafts.write(threadId, 'unsent text');
  runs.startSubmission(threadId, { text: 'sending text' });

  session.reset();

  expect(signal.aborted).toBe(true);
  expect(runs.getPendingSubmission(threadId)).toBeNull();
  expect(session.queryClient.getQueryData(threadKey)).toBeUndefined();
  expect(drafts.read(threadId)).toBe('');
});
