import { expect, it } from 'vitest';
import { createThreadRunReattachment } from './thread-run-reattachment';

it('ignores a server snapshot older than the locally finished run', () => {
  const policy = createThreadRunReattachment();
  policy.observe('thread', true, 0, 100);
  policy.observe('thread', false, 0, 200);
  expect(
    policy.shouldAttach({
      threadId: 'thread',
      sessionResetAt: 0,
      streaming: false,
      locallyActive: false,
      stopped: false,
      serverRunActive: true,
      dataUpdatedAt: 150,
    }),
  ).toBe(false);
  expect(
    policy.shouldAttach({
      threadId: 'thread',
      sessionResetAt: 0,
      streaming: false,
      locallyActive: false,
      stopped: false,
      serverRunActive: true,
      dataUpdatedAt: 250,
    }),
  ).toBe(true);
});

it('suppresses repeated failed attaches until the server no longer lists the run', () => {
  const policy = createThreadRunReattachment();
  const snapshot = {
    threadId: 'thread',
    sessionResetAt: 0,
    streaming: false,
    locallyActive: false,
    stopped: false,
    serverRunActive: true,
    dataUpdatedAt: 100,
  };
  policy.observe('thread', false, 0, 0);
  policy.attachFailed('thread', 0);
  expect(policy.shouldAttach(snapshot)).toBe(false);
  policy.shouldAttach({ ...snapshot, serverRunActive: false });
  expect(policy.shouldAttach(snapshot)).toBe(true);
});
