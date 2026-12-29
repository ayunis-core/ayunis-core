import {
  INTERNAL_ERROR,
  isJSONRPCResponse,
  type JSONRPCMessage,
  type JSONRPCResponse,
  parseJSONRPCMessage,
  type Transport,
} from '@modelcontextprotocol/server';

import {
  MAX_MESSAGES_PER_BATCH,
  MAX_POST_BODY_BYTES,
  type PollRequest,
  type PollResponse,
  type PostMessagesRequest,
  type SequencedMessage,
} from '../endpoints';
import { SessionEndedError } from '../errors';
import {
  POLL_REQUEST_TIMEOUT_MS,
  RECONNECT_BACKOFF,
  type ReconnectBackoff,
  reconnectDelayMs,
} from '../liveness';
import { SequencedInbox, sleep, toError } from '../transport-support';

export interface LongPollServerTransportOptions {
  /**
   * Sends one long poll to Core. Throw {@link SessionEndedError} when Core
   * ended the session; any other error is retried with backoff.
   */
  poll: (request: PollRequest, signal: AbortSignal) => Promise<PollResponse>;
  /**
   * Posts one batch to Core, at most {@link MAX_POST_BODY_BYTES} of JSON.
   * Errors are handled like those of `poll`.
   */
  post: (request: PostMessagesRequest, signal: AbortSignal) => Promise<void>;
  pollTimeoutMs?: number;
  backoff?: ReconnectBackoff;
}

interface PendingMessage extends SequencedMessage {
  /** Size of the entry in a post body, in UTF-8 bytes. */
  bytes: number;
  resolve: () => void;
  reject: (error: Error) => void;
}

const POST_BODY_OVERHEAD_BYTES = postedBytes({ messages: [] });

function postedBytes(value: unknown): number {
  return Buffer.byteLength(JSON.stringify(value));
}

function fitsInOnePost(entryBytes: number): boolean {
  return POST_BODY_OVERHEAD_BYTES + entryBytes <= MAX_POST_BODY_BYTES;
}

/**
 * The runner's side of the link: an MCP server transport that receives Core's
 * messages by long polling and sends its own by posting them. HTTP stays with
 * the caller, which supplies `poll` and `post`.
 */
export class LongPollServerTransport implements Transport {
  onclose?: () => void;
  onerror?: (error: Error) => void;
  onmessage?: (message: JSONRPCMessage) => void;

  private readonly inbox = new SequencedInbox();
  private readonly outbox: PendingMessage[] = [];
  private readonly closing = new AbortController();
  private nextSeq = 1;
  private started = false;
  private flushing = false;

  constructor(private readonly options: LongPollServerTransportOptions) {}

  get closed(): boolean {
    return this.closing.signal.aborted;
  }

  start(): Promise<void> {
    if (this.started) {
      return Promise.reject(new Error('Transport already started'));
    }
    this.started = true;
    void this.pollUntilClosed();
    return Promise.resolve();
  }

  send(message: JSONRPCMessage): Promise<void> {
    if (this.closed) {
      return Promise.reject(new SessionEndedError('Transport is closed'));
    }
    const entry = { seq: this.nextSeq, message };
    const bytes = postedBytes(entry);
    if (fitsInOnePost(bytes)) {
      this.nextSeq++;
      return this.enqueue(entry, bytes);
    }
    // Core would refuse every post carrying this message, so it is never sent.
    // Core still gets an answer for a response; anything else is dropped.
    const reason = `The message is ${bytes} bytes; at most ${MAX_POST_BODY_BYTES} bytes fit in one post to Ayunis`;
    if (isJSONRPCResponse(message)) this.answerInstead(message, reason);
    return Promise.reject(new Error(reason));
  }

  close(): Promise<void> {
    if (this.closed) return Promise.resolve();
    this.closing.abort();
    const error = new SessionEndedError('Transport is closed');
    for (const pending of this.outbox.splice(0)) pending.reject(error);
    this.onclose?.();
    return Promise.resolve();
  }

  private enqueue(entry: SequencedMessage, bytes: number): Promise<void> {
    return new Promise<void>((resolve, reject) => {
      this.outbox.push({ ...entry, bytes, resolve, reject });
      void this.flush();
    });
  }

  private answerInstead(response: JSONRPCResponse, reason: string): void {
    const entry = {
      seq: this.nextSeq++,
      message: {
        jsonrpc: '2.0' as const,
        id: response.id,
        error: { code: INTERNAL_ERROR, message: `Result too large: ${reason}` },
      },
    };
    this.enqueue(entry, postedBytes(entry)).catch(() => undefined);
  }

  private async pollUntilClosed(): Promise<void> {
    let failures = 0;
    while (!this.closed) {
      try {
        const response = await this.options.poll(
          { ack: this.inbox.lastSeq },
          this.pollSignal(),
        );
        failures = 0;
        this.deliver(response.messages);
      } catch (error) {
        if (!(await this.recover(error, failures++))) return;
      }
    }
  }

  private async flush(): Promise<void> {
    if (this.flushing) return;
    this.flushing = true;
    let failures = 0;
    try {
      while (this.outbox.length > 0 && !this.closed) {
        const batch = this.nextBatch();
        try {
          await this.options.post(
            { messages: batch.map(({ seq, message }) => ({ seq, message })) },
            this.closing.signal,
          );
          failures = 0;
          this.outbox.splice(0, batch.length);
          for (const pending of batch) pending.resolve();
        } catch (error) {
          if (!(await this.recover(error, failures++))) return;
        }
      }
    } finally {
      this.flushing = false;
    }
  }

  /** The oldest messages that fit in one post, at least one. */
  private nextBatch(): PendingMessage[] {
    let bytes = POST_BODY_OVERHEAD_BYTES;
    let count = 0;
    for (const pending of this.outbox) {
      const added = pending.bytes + (count > 0 ? 1 : 0);
      if (count === MAX_MESSAGES_PER_BATCH) break;
      if (count > 0 && bytes + added > MAX_POST_BODY_BYTES) break;
      bytes += added;
      count++;
    }
    return this.outbox.slice(0, count);
  }

  /** Returns false when the transport closed and the caller should stop. */
  private async recover(error: unknown, failures: number): Promise<boolean> {
    if (this.closed) return false;
    this.onerror?.(toError(error));
    if (error instanceof SessionEndedError) {
      await this.close();
      return false;
    }
    await sleep(
      reconnectDelayMs(failures, this.options.backoff ?? RECONNECT_BACKOFF),
      this.closing.signal,
    );
    return !this.closed;
  }

  private deliver(entries: readonly SequencedMessage[]): void {
    for (const entry of this.inbox.accept(entries)) {
      if (this.closed) return;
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

  private pollSignal(): AbortSignal {
    return AbortSignal.any([
      this.closing.signal,
      AbortSignal.timeout(
        this.options.pollTimeoutMs ?? POLL_REQUEST_TIMEOUT_MS,
      ),
    ]);
  }
}
