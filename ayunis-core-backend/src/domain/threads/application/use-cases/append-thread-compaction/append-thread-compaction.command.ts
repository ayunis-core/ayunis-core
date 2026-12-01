import type { UUID } from 'crypto';

export class AppendThreadCompactionCommand {
  public readonly threadId: UUID;
  /** In token form (`{{pii:…}}`) in anonymous threads, as the model returned it. */
  public readonly summary: string;
  public readonly lastCompactedMessageId: UUID;

  constructor(params: {
    threadId: UUID;
    summary: string;
    lastCompactedMessageId: UUID;
  }) {
    this.threadId = params.threadId;
    this.summary = params.summary;
    this.lastCompactedMessageId = params.lastCompactedMessageId;
  }
}
