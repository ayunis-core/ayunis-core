import type { PollRequest } from '@ayunis/environment-protocol';
import type { RunnerCredential } from 'src/domain/environments/application/models/runner-credential.model';

export class PollEnvironmentSessionCommand {
  constructor(
    readonly runner: RunnerCredential,
    readonly sessionId: string,
    readonly request: PollRequest,
    /** Aborts when the runner's request goes away. */
    readonly signal: AbortSignal,
  ) {}
}
