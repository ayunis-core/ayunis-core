import type { PostMessagesRequest } from '@ayunis/environment-protocol';
import type { RunnerCredential } from 'src/domain/environments/application/models/runner-credential.model';

export class ReceiveEnvironmentMessagesCommand {
  constructor(
    readonly runner: RunnerCredential,
    readonly sessionId: string,
    readonly request: PostMessagesRequest,
  ) {}
}
