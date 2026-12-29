import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { SessionEndedError } from '../errors';
import { isRunnerOnline, LONG_POLL_MAX_HOLD_MS } from '../liveness';
import { LongPollClientTransport } from './long-poll-client-transport';

const ping = (id: number) => ({ jsonrpc: '2.0' as const, id, method: 'ping' });

describe('LongPollClientTransport', () => {
  let now: number;
  let transport: LongPollClientTransport;

  beforeEach(() => {
    vi.useFakeTimers();
    now = 0;
    transport = new LongPollClientTransport({
      maxHoldMs: 60_000,
      now: () => now,
    });
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it('answers an idle poll with an empty batch after at most 25 s', async () => {
    const poll = transport.poll({ ack: 0 });

    await vi.advanceTimersByTimeAsync(LONG_POLL_MAX_HOLD_MS - 1);
    let settled = false;
    void poll.then(() => (settled = true));
    await Promise.resolve();
    expect(settled).toBe(false);

    await vi.advanceTimersByTimeAsync(1);
    await expect(poll).resolves.toEqual({ messages: [] });
  });

  it('answers a waiting poll as soon as Core sends a message', async () => {
    const poll = transport.poll({ ack: 0 });

    await transport.send(ping(1));

    await expect(poll).resolves.toEqual({
      messages: [{ seq: 1, message: ping(1) }],
    });
  });

  it('keeps messages until the runner acknowledges them', async () => {
    await transport.send(ping(1));
    await transport.send(ping(2));

    const first = await transport.poll({ ack: 0 });
    const again = await transport.poll({ ack: 0 });
    const afterAck = await transport.poll({ ack: 1 });

    expect(first.messages.map((entry) => entry.seq)).toEqual([1, 2]);
    expect(again.messages.map((entry) => entry.seq)).toEqual([1, 2]);
    expect(afterAck.messages.map((entry) => entry.seq)).toEqual([2]);
  });

  it('ends a waiting poll with an empty batch when a newer poll arrives', async () => {
    const older = transport.poll({ ack: 0 });
    const newer = transport.poll({ ack: 0 });

    await expect(older).resolves.toEqual({ messages: [] });
    await transport.send(ping(1));
    await expect(newer).resolves.toEqual({
      messages: [{ seq: 1, message: ping(1) }],
    });
  });

  it('ends a poll whose request was aborted', async () => {
    const controller = new AbortController();
    const poll = transport.poll({ ack: 0 }, { signal: controller.signal });

    controller.abort();

    await expect(poll).resolves.toEqual({ messages: [] });
  });

  it('rejects waiting and new polls once the session is closed', async () => {
    const waiting = transport.poll({ ack: 0 });

    await transport.close();

    await expect(waiting).rejects.toBeInstanceOf(SessionEndedError);
    await expect(transport.poll({ ack: 0 })).rejects.toBeInstanceOf(
      SessionEndedError,
    );
    await expect(transport.send(ping(1))).rejects.toBeInstanceOf(
      SessionEndedError,
    );
  });

  it('reports the runner online while polling and for 60 s afterwards', async () => {
    expect(isRunnerOnline(transport.liveness(), now)).toBe(false);

    const poll = transport.poll({ ack: 0 });
    expect(transport.liveness().pollOpen).toBe(true);
    now = 10_000;
    await transport.send(ping(1));
    await poll;

    expect(transport.liveness()).toEqual({
      pollOpen: false,
      lastPollEndedAt: 10_000,
    });
    expect(isRunnerOnline(transport.liveness(), 69_999)).toBe(true);
    expect(isRunnerOnline(transport.liveness(), 70_000)).toBe(false);
  });
});
