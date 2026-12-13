import type { Hook, Usage } from '@ayunis/agent-runtime';
import { Injectable } from '@nestjs/common';
import type { UUID } from 'crypto';
import { UpdateThreadContextTokensCommand } from 'src/domain/threads/application/use-cases/update-thread-context-tokens/update-thread-context-tokens.command';
import { UpdateThreadContextTokensUseCase } from 'src/domain/threads/application/use-cases/update-thread-context-tokens/update-thread-context-tokens.use-case';

/**
 * Stores the context size the provider measured for each model call of the
 * root run on the thread, so the next run starts from the last measurement.
 * A child run's context is its own, not the thread's.
 */
@Injectable()
export class ContextSizeHookFactory {
  constructor(
    private readonly updateThreadContextTokensUseCase: UpdateThreadContextTokensUseCase,
  ) {}

  create(params: { threadId: UUID }): Hook {
    return {
      name: 'ayunis-context-size',
      inheritToChildRuns: false,
      // A missed measurement only makes the next run's estimate less precise.
      afterModelCallFailureMode: 'best_effort',
      afterModelCall: async (ctx) => {
        const contextTokens = measuredContextTokens(ctx.outcome.usage);
        if (contextTokens === undefined) return;
        await this.updateThreadContextTokensUseCase.execute(
          new UpdateThreadContextTokensCommand({
            threadId: params.threadId,
            contextTokens,
          }),
        );
      },
    };
  }
}

/** The call's whole context: what it was sent and what it returned. */
export function measuredContextTokens(
  usage: Readonly<Usage>,
): number | undefined {
  const counts = [
    usage.inputTokens,
    usage.cacheReadInputTokens,
    usage.cacheWriteInputTokens,
    usage.outputTokens,
  ];
  if (counts.every((count) => count === undefined)) return undefined;
  return counts.reduce<number>((total, count) => total + (count ?? 0), 0);
}
