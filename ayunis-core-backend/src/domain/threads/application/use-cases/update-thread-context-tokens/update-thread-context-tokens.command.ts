import type { UUID } from 'crypto';

export class UpdateThreadContextTokensCommand {
  public readonly threadId: UUID;
  public readonly contextTokens: number;

  constructor(params: { threadId: UUID; contextTokens: number }) {
    this.threadId = params.threadId;
    this.contextTokens = params.contextTokens;
  }
}
