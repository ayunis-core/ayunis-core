import type { UUID } from 'crypto';

export class CallEnvironmentToolCommand {
  constructor(
    readonly environmentId: UUID,
    readonly toolName: string,
    readonly args: Record<string, unknown>,
    /** Aborting it sends the runner an MCP cancellation. */
    readonly signal?: AbortSignal,
  ) {}
}
