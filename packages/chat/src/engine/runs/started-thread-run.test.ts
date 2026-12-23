import { describe, expect, it, vi } from 'vitest';
import { createChatRunLifecycle } from './run-lifecycle';
import type { RunEndpoints } from './run-endpoints';

const threadId = 'thread-1';

function setup() {
  const send = vi.fn<RunEndpoints['send']>(() =>
    Promise.resolve(new Response('data: {}\n\n')),
  );
  const cancel = vi.fn((_threadId: string) => Promise.resolve());
  const runs = createChatRunLifecycle({ send, cancel });
  runs.startThreadRun({ threadId, text: 'Hallo', images: [] });
  return { runs, send, cancel, signal: () => send.mock.calls[0][1] };
}

describe('a new chat’s first message', () => {
  it('is cancelled on the server and dropped when stopped before its chat took it', () => {
    const { runs, cancel, signal } = setup();

    runs.cancelStartedThreadRun(threadId);

    expect(cancel).toHaveBeenCalledWith(threadId);
    expect(signal().aborted).toBe(true);
    expect(runs.isThreadRunActive(threadId)).toBe(false);
    expect(runs.takeStartedThreadRun(threadId)).toBeNull();
  });

  it('is left to its chat once taken, where stopping is the chat’s own', () => {
    const { runs, cancel, signal } = setup();
    expect(runs.takeStartedThreadRun(threadId)).not.toBeNull();

    runs.cancelStartedThreadRun(threadId);

    expect(cancel).not.toHaveBeenCalled();
    expect(signal().aborted).toBe(false);
    expect(runs.isThreadRunActive(threadId)).toBe(true);
  });
});
