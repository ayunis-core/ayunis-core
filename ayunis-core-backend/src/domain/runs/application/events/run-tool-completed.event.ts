import type { RunExecutionPath } from 'src/domain/runs/application/models/run-execution-path.model';

export type RunToolOutcome = 'success' | 'error' | 'aborted';

export class RunToolCompletedEvent {
  static readonly EVENT_NAME = 'run.tool-completed';

  constructor(
    public readonly executionPath: RunExecutionPath,
    public readonly outcome: RunToolOutcome,
  ) {}
}
