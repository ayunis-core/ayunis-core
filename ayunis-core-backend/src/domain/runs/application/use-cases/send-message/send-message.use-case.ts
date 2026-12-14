import { Injectable, Logger } from '@nestjs/common';
import { ContextService } from 'src/common/context/services/context.service';
import { getRequiredUserContext } from 'src/common/context/required-context';
import type { RunEvent } from 'src/domain/runs/application/models/run-events.model';
import { RunUserInput } from 'src/domain/runs/domain/run-input.entity';
import { ActiveThreadRuns } from 'src/domain/runs/application/services/active-thread-runs.service';
import type { ActiveThreadRun } from 'src/domain/runs/application/util/active-thread-run.util';
import { ExecuteRunAndSetTitleUseCase } from 'src/domain/runs/application/use-cases/execute-run-and-set-title/execute-run-and-set-title.use-case';
import { ExecuteRunAndSetTitleCommand } from 'src/domain/runs/application/use-cases/execute-run-and-set-title/execute-run-and-set-title.command';
import { SendMessageCommand } from './send-message.command';

/**
 * Starts the run detached from the request and streams it to the requester.
 * The requester leaving ends only its stream: the run keeps going until it
 * finishes, its owner cancels it, or nobody has watched it for a while.
 */
@Injectable()
export class SendMessageUseCase {
  private readonly logger = new Logger(SendMessageUseCase.name);

  constructor(
    private readonly executeRunAndSetTitleUseCase: ExecuteRunAndSetTitleUseCase,
    private readonly contextService: ContextService,
    private readonly activeThreadRuns: ActiveThreadRuns,
  ) {}

  async *execute(command: SendMessageCommand): AsyncGenerator<RunEvent> {
    const run = this.startRun(command);
    yield* run.subscribe(command.signal);
  }

  private startRun(command: SendMessageCommand): ActiveThreadRun {
    try {
      const { userId } = getRequiredUserContext(this.contextService);
      return this.activeThreadRuns.startDetached(
        { threadId: command.threadId, userId },
        (signal) => this.runEvents(command, signal),
      );
    } catch (error) {
      if (command.input instanceof RunUserInput) command.input.releaseImages();
      throw error;
    }
  }

  private async *runEvents(
    command: SendMessageCommand,
    signal: AbortSignal,
  ): AsyncGenerator<RunEvent> {
    try {
      yield* this.executeRunAndSetTitleUseCase.execute(
        new ExecuteRunAndSetTitleCommand({
          threadId: command.threadId,
          input: command.input,
          streaming: command.streaming,
          signal,
        }),
      );
    } finally {
      // The run releases its images once they are persisted; this covers
      // failures before it got that far.
      if (command.input instanceof RunUserInput) command.input.releaseImages();
    }
  }
}
