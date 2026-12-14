import type { ThreadRunLock } from 'src/domain/runs/application/services/thread-run-lock.service';
import type { RunExecutionOutcome } from 'src/domain/runs/application/models/run-execution-outcome.model';
import type { RunStreamItem } from 'src/domain/runs/domain/run-pii-masks-update.entity';
import type { ExecuteRunCommand } from 'src/domain/runs/application/use-cases/execute-run/execute-run.command';
import { RunUserInput } from 'src/domain/runs/domain/run-input.entity';

type RunStream = AsyncGenerator<RunStreamItem, RunExecutionOutcome, void>;

export async function openThreadRun(
  lock: ThreadRunLock,
  command: ExecuteRunCommand,
  open: () => Promise<RunStream>,
): Promise<RunStream> {
  try {
    return await lock.holdWhile(command.threadId, open, command.signal);
  } catch (error) {
    if (command.input instanceof RunUserInput) command.input.releaseImages();
    if (!isRunCancellation(error, command.signal)) throw error;
    return abortedRun();
  }
}

function isRunCancellation(error: unknown, signal?: AbortSignal): boolean {
  return (
    signal?.aborted === true &&
    (error === signal.reason ||
      (typeof error === 'object' &&
        error !== null &&
        'name' in error &&
        error.name === 'AbortError'))
  );
}

// eslint-disable-next-line @typescript-eslint/require-await -- Cancelled runs use the async stream contract without doing I/O.
async function* abortedRun(): RunStream {
  yield* [];
  return 'aborted';
}
