import { describe, expect, it, vi } from 'vitest';
import { createRunClient } from './create-run-client';
import type { RunEndpoints } from './run-endpoints';
function controlledStream() {
  let controller!: ReadableStreamDefaultController<Uint8Array>;
  const response = new Response(
    new ReadableStream<Uint8Array>({
      start(value) {
        controller = value;
      },
    }),
  );
  const encoder = new TextEncoder();
  return {
    response,
    emit(event: object) {
      controller.enqueue(encoder.encode(`data: ${JSON.stringify(event)}\n`));
    },
    finish() {
      controller.close();
    },
  };
}
describe('package run lifecycle', () => {
  it('keeps streams and subscribers isolated between runtimes with the same thread id', async () => {
    const first = controlledStream();
    const second = controlledStream();
    const firstSession = createRunClient({
      transport: {
        send: () => Promise.resolve(first.response),
      },
    });
    const otherSession = createRunClient({
      transport: {
        send: () => Promise.resolve(second.response),
      },
    });
    const receiveFirst = vi.fn();
    const receiveSecond = vi.fn();
    firstSession.subscribe('thread', receiveFirst);
    otherSession.subscribe('thread', receiveSecond);
    const firstRun = firstSession.run({
      threadId: 'thread',
      text: 'First session',
    });
    const secondRun = otherSession.run({
      threadId: 'thread',
      text: 'Second session',
    });
    first.emit({ type: 'message', message: { id: 'first-answer' } });
    second.emit({ type: 'message', message: { id: 'second-answer' } });
    first.finish();
    second.finish();
    await Promise.all([firstRun, secondRun]);
    expect(receiveFirst.mock.calls).toEqual([
      [
        {
          type: 'message',
          message: { id: 'first-answer' },
        },
      ],
    ]);
    expect(receiveSecond.mock.calls).toEqual([
      [
        {
          type: 'message',
          message: { id: 'second-answer' },
        },
      ],
    ]);
  });
  it('clears buffered events and ignores late callbacks when a session ends', async () => {
    const stream = controlledStream();
    const ended = vi.fn();
    const observed = vi.fn();
    const runtime = createRunClient({
      transport: {
        send: () => Promise.resolve(stream.response),
      },
    });
    const run = runtime.run(
      { threadId: 'thread', text: 'Prior session' },
      {
        onComplete: ended,
        onEvent: observed,
      },
    );
    stream.emit({ type: 'masks', masks: [{ id: 'old-mask' }] });
    await vi.waitFor(() => expect(observed).toHaveBeenCalledOnce());
    runtime.reset();
    const newSession = vi.fn();
    runtime.subscribe('thread', newSession);
    stream.emit({ type: 'message', message: { id: 'late-response' } });
    stream.finish();
    await run;
    expect(newSession).not.toHaveBeenCalled();
    expect(ended).not.toHaveBeenCalled();
  });
  it('replays only the latest snapshots to a returning thread and in mask-first order', async () => {
    const stream = controlledStream();
    const seen = vi.fn();
    const runtime = createRunClient({
      transport: {
        send: async () => stream.response,
      },
    });
    const otherThread = vi.fn();
    runtime.subscribe('other', otherThread);
    const run = runtime.run(
      { threadId: 'thread', text: 'Prompt' },
      { onEvent: seen },
    );
    stream.emit({ type: 'message', message: { id: 'reply', revision: 1 } });
    stream.emit({ type: 'message', message: { id: 'reply', revision: 2 } });
    stream.emit({ type: 'masks', masks: [{ id: 'mask' }] });
    await vi.waitFor(() => expect(seen).toHaveBeenCalledTimes(3));
    const returning = vi.fn();
    runtime.subscribe('thread', returning);
    expect(returning.mock.calls).toEqual([
      [{ type: 'masks', masks: [{ id: 'mask' }] }],
      [{ type: 'message', message: { id: 'reply', revision: 2 } }],
    ]);
    expect(otherThread).not.toHaveBeenCalled();
    stream.finish();
    await run;
  });
  it('preserves a newer stop when the previous session’s cancel request fails', async () => {
    const report = vi
      .spyOn(console, 'error')
      .mockImplementation(() => undefined);
    try {
      let rejectFirstCancel!: (error: Error) => void;
      const firstCancel = new Promise<void>((_, reject) => {
        rejectFirstCancel = reject;
      });
      const cancel = vi
        .fn<NonNullable<RunEndpoints['cancel']>>()
        .mockReturnValueOnce(firstCancel)
        .mockResolvedValueOnce(undefined);
      const runtime = createRunClient({
        transport: {
          send: async () => new Response(null, { status: 204 }),
          cancel,
        },
      });
      runtime.stopThreadRun('thread');
      runtime.reset();
      runtime.stopThreadRun('thread');
      rejectFirstCancel(new Error('Old session ended'));
      await vi.waitFor(() => expect(report).toHaveBeenCalled());
      expect(runtime.isThreadRunStopped('thread')).toBe(true);
    } finally {
      report.mockRestore();
    }
  });
});
describe('compacting status', () => {
  const started = { type: 'compaction', status: 'started' };
  const ended = { type: 'compaction', status: 'ended' };
  function compactingRun() {
    const stream = controlledStream();
    const followed = controlledStream();
    const seen = vi.fn();
    const runtime = createRunClient({
      transport: {
        send: async () => stream.response,
        follow: async () => followed.response,
        cancel: async () => undefined,
      },
    });
    const run = runtime.run(
      { threadId: 'thread', text: 'Prompt' },
      { onEvent: seen },
    );
    const isCompacting = () => runtime.getCompactingThreadIds().has('thread');
    return { stream, followed, seen, runtime, run, isCompacting };
  }
  it('shows a chat as compacting from the started until the ended event', async () => {
    const { stream, seen, run, isCompacting } = compactingRun();
    stream.emit(started);
    await vi.waitFor(() => expect(seen).toHaveBeenCalledTimes(1));
    expect(isCompacting()).toBe(true);
    stream.emit(ended);
    await vi.waitFor(() => expect(seen).toHaveBeenCalledTimes(2));
    expect(isCompacting()).toBe(false);
    stream.finish();
    await run;
  });
  it('stops showing a compaction the run never ended once the run ends', async () => {
    const { stream, seen, run, isCompacting } = compactingRun();
    stream.emit(started);
    await vi.waitFor(() => expect(seen).toHaveBeenCalledOnce());
    stream.finish();
    await run;
    expect(isCompacting()).toBe(false);
  });
  it('stops showing the compaction when the user stops the run', async () => {
    const { stream, seen, runtime, run, isCompacting } = compactingRun();
    stream.emit(started);
    await vi.waitFor(() => expect(seen).toHaveBeenCalledOnce());
    runtime.stopThreadRun('thread');
    expect(isCompacting()).toBe(false);
    stream.finish();
    await run;
  });
  it('does not carry a compaction into a re-attached run whose replay has none', async () => {
    const { stream, followed, seen, runtime, run, isCompacting } =
      compactingRun();
    stream.emit(started);
    await vi.waitFor(() => expect(seen).toHaveBeenCalledOnce());
    const attached = runtime.run({ threadId: 'thread', isAttach: true });
    expect(isCompacting()).toBe(false);
    stream.finish();
    followed.finish();
    await Promise.all([run, attached]);
  });
});
