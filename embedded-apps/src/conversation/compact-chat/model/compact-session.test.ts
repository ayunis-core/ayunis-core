import { getThreadsControllerFindOneQueryKey } from '@/shared/api/endpoints';
import { expect, it, vi } from 'vitest';
import { createCompactSession } from '@/conversation/compact-chat/model/compact-session';

it('drops cached thread data, unsent drafts, and pending submissions on session reset', () => {
  const session = createCompactSession(vi.fn());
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
