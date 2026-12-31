import { Injectable } from '@nestjs/common';
import type { UUID } from 'crypto';
import type { FinishedCompaction } from 'src/domain/runs/application/util/agent-runtime/compaction-events.util';
import { AppendThreadCompactionCommand } from 'src/domain/threads/application/use-cases/append-thread-compaction/append-thread-compaction.command';
import { AppendThreadCompactionUseCase } from 'src/domain/threads/application/use-cases/append-thread-compaction/append-thread-compaction.use-case';
import { UpdateThreadContextTokensCommand } from 'src/domain/threads/application/use-cases/update-thread-context-tokens/update-thread-context-tokens.command';
import { UpdateThreadContextTokensUseCase } from 'src/domain/threads/application/use-cases/update-thread-context-tokens/update-thread-context-tokens.use-case';
import { ThreadsConstants } from 'src/domain/threads/domain/threads.constants';

/**
 * Stores a compaction a run finished. The thread's measured context size
 * still counts the compacted messages until a later call measures again, so
 * it is cleared: a run that starts before then estimates the compacted
 * history instead of compacting again on the stale size.
 */
@Injectable()
export class ThreadCompactionRecorder {
  constructor(
    private readonly appendThreadCompactionUseCase: AppendThreadCompactionUseCase,
    private readonly updateThreadContextTokensUseCase: UpdateThreadContextTokensUseCase,
  ) {}

  async record(threadId: UUID, compaction: FinishedCompaction): Promise<void> {
    await this.appendThreadCompactionUseCase.execute(
      new AppendThreadCompactionCommand({ threadId, ...compaction }),
    );
    await this.updateThreadContextTokensUseCase.execute(
      new UpdateThreadContextTokensCommand({
        threadId,
        contextTokens: ThreadsConstants.CONTEXT_NOT_MEASURED,
      }),
    );
  }
}
