import type { UUID } from 'crypto';
import { randomUUID } from 'crypto';

/**
 * A summary of a thread's history up to and including
 * `lastCompactedMessageId`. The model sees the summary in place of those
 * messages; the stored messages stay complete. In anonymous threads the
 * summary is in token form (`{{pii:…}}`), like an assistant message.
 */
export class ThreadCompaction {
  readonly id: UUID;
  readonly threadId: UUID;
  readonly summary: string;
  readonly lastCompactedMessageId: UUID;
  readonly createdAt: Date;

  constructor(params: {
    id?: UUID;
    threadId: UUID;
    summary: string;
    lastCompactedMessageId: UUID;
    createdAt?: Date;
  }) {
    this.id = params.id ?? randomUUID();
    this.threadId = params.threadId;
    this.summary = params.summary;
    this.lastCompactedMessageId = params.lastCompactedMessageId;
    this.createdAt = params.createdAt ?? new Date();
  }
}
