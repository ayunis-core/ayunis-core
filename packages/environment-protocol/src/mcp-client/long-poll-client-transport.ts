import {
  type JSONRPCMessage,
  parseJSONRPCMessage,
  type Transport,
} from '@modelcontextprotocol/client';

import {
  MAX_MESSAGES_PER_BATCH,
  type PollRequest,
  type PollResponse,
  type PostMessagesRequest,
  type SequencedMessage,
} from '../endpoints';
import { SessionEndedError } from '../errors';
import { LONG_POLL_MAX_HOLD_MS, type RunnerLiveness } from '../liveness';
import { SequencedInbox, toError } from '../transport-support';

export interface LongPollClientTransportOptions {
  /** Capped at {@link LONG_POLL_MAX_HOLD_MS}. */
  maxHoldMs?: number;
  now?: () => number;
}

export interface PollOptions {
  /** Aborts when the runner's HTTP request goes away. */
  signal?: AbortSignal;
}

/**
 * Core's side of the link: an MCP client transport whose outgoing messages
 * wait until the runner's next long poll collects them, and whose incoming
 * messages arrive through the runner's posts. Core's HTTP handlers call
 * {@link poll} and {@link receive}; a closed transport makes both throw
 * {@link SessionEndedError}.
 */
export class LongPollClientTransport implements Transport {
  onclose?: () => void;
  onerror?: (error: Error) => void;
  onmessage?: (message: JSONRPCMessage) => void;

  private readonly inbox = new SequencedInbox();
  private outbox: SequencedMessage[] = [];
  private nextSeq = 1;
  private isClosed = false;
  private openPolls = 0;
  private lastPollEndedAt: number | null = null;
  private wakeWaitingPoll?: () => void;
  private readonly maxHoldMs: number;
  private readonly now: () => number;

  constructor(options: LongPollClientTransportOptions = {}) {
    this.maxHoldMs = Math.min(
      options.maxHoldMs ?? LONG_POLL_MAX_HOLD_MS,
      LONG_POLL_MAX_HOLD_MS,
    );
    this.now = options.now ?? Date.now;
  }

  get closed(): boolean {
    return this.isClosed;
  }

  start(): Promise<void> {
    return Promise.resolve();
  }

  send(message: JSONRPCMessage): Promise<void> {
    if (this.isClosed) {
      return Promise.reject(new SessionEndedError('Transport is closed'));
    }
    this.outbox.push({ seq: this.nextSeq++, message });
    this.wakeWaitingPoll?.();
    return Promise.resolve();
  }

  close(): Promise<void> {
    if (this.isClosed) return Promise.resolve();
    this.isClosed = true;
    this.outbox = [];
    this.wakeWaitingPoll?.();
    this.onclose?.();
    return Promise.resolve();
  }

  /**
   * Answers one long poll: drops what the runner acknowledged, then returns
   * the unacknowledged messages, waiting up to the hold time for the first
   * one. A newer poll ends a waiting older one with an empty batch.
   */
  async poll(
    request: PollRequest,
    options: PollOptions = {},
  ): Promise<PollResponse> {
    this.assertOpen();
    this.outbox = this.outbox.filter((entry) => entry.seq > request.ack);
    this.wakeWaitingPoll?.();
    this.openPolls++;
    try {
      if (this.outbox.length === 0) await this.waitForWake(options.signal);
      this.assertOpen();
      return { messages: this.outbox.slice(0, MAX_MESSAGES_PER_BATCH) };
    } finally {
      this.openPolls--;
      this.lastPollEndedAt = this.now();
    }
  }

  /** Hands a batch the runner posted to the MCP client. */
  receive(request: PostMessagesRequest): void {
    this.assertOpen();
    for (const entry of this.inbox.accept(request.messages)) {
      let message: JSONRPCMessage;
      try {
        message = parseJSONRPCMessage(entry.message);
      } catch (error) {
        this.onerror?.(toError(error));
        continue;
      }
      this.onmessage?.(message);
    }
  }

  liveness(): RunnerLiveness {
    return {
      pollOpen: this.openPolls > 0,
      lastPollEndedAt: this.lastPollEndedAt,
    };
  }

  /**
   * Resolves when a message is queued, the hold time runs out, the request is
   * aborted, a newer poll takes over or the transport closes.
   */
  private waitForWake(signal?: AbortSignal): Promise<void> {
    return new Promise((resolve) => {
      if (signal?.aborted) {
        resolve();
        return;
      }
      const wake = () => {
        clearTimeout(timer);
        signal?.removeEventListener('abort', wake);
        if (this.wakeWaitingPoll === wake) this.wakeWaitingPoll = undefined;
        resolve();
      };
      const timer = setTimeout(wake, this.maxHoldMs);
      signal?.addEventListener('abort', wake, { once: true });
      this.wakeWaitingPoll = wake;
    });
  }

  private assertOpen(): void {
    if (this.isClosed) throw new SessionEndedError('Session has ended');
  }
}
