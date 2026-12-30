import type {
  WorkspaceToolContext,
  WorkspaceToolProgress,
  WorkspaceToolResult,
} from '../contracts';
import { ToolInput } from '../input';
import type { OutputLimits } from '../limits';
import { formatSize } from '../limits';
import type { CommandOutcome } from '../operations';
import { ABORTED_RESULT, failure, success } from '../tool-failure';
import type { RenderedOutput } from './command-output';
import { CommandOutput } from './command-output';
import { commandRefusal } from './command-policy';
import type { ShellEnvironment, ToolEnvironment } from './tool-environment';

const PROGRESS_INTERVAL_MS = 1000;
/** setTimeout's limit. */
const MAX_TIMER_SECONDS = 2_147_483;

export const bashInputSchema = {
  type: 'object',
  properties: {
    command: {
      type: 'string',
      minLength: 1,
      description: 'Bash command to execute',
    },
    timeout: {
      type: 'number',
      exclusiveMinimum: 0,
      description: 'Timeout in seconds (optional)',
    },
  },
  required: ['command'],
  additionalProperties: false,
} as const;

export function bashDescription(
  limits: OutputLimits,
  shell: ShellEnvironment,
): string {
  const timeout =
    shell.maxTimeoutSeconds === undefined
      ? 'Optionally provide a timeout in seconds.'
      : `Optionally provide a timeout in seconds; commands are stopped after at most ${shell.maxTimeoutSeconds} seconds.`;
  const fullOutput =
    shell.outputStore === undefined
      ? ''
      : ' If truncated, the full output is saved to a file you can read with the read tool.';
  return [
    'Execute a bash command in the working directory (ls, grep, find, etc.). Returns stdout and stderr combined.',
    `Output is truncated to the last ${limits.maxLines} lines or ${formatSize(limits.maxBytes)} (whichever is hit first).${fullOutput}`,
    timeout,
    'Commands run without a terminal or input; processes they start in the background are stopped when the command ends.',
    'Use the read tool to examine files instead of cat or sed.',
  ].join(' ');
}

export function createBashHandler(
  env: ToolEnvironment,
  shell: ShellEnvironment,
) {
  return async (
    input: unknown,
    { signal, onProgress }: WorkspaceToolContext,
  ): Promise<WorkspaceToolResult> => {
    const values = ToolInput.parse('bash', input, ['command', 'timeout']);
    const command = values.string('command', { nonEmpty: true });
    const requested = values.optionalPositiveNumber('timeout');
    const refusal = commandRefusal(
      command,
      shell.allowedCommands,
      shell.forbiddenCommands,
    );
    if (refusal !== undefined) return failure('command_refused', refusal);
    const cwd = await env.resolver.canonicalRoot();
    if (signal?.aborted) return ABORTED_RESULT;
    const timeoutSeconds = effectiveTimeout(requested, shell.maxTimeoutSeconds);
    const output = new CommandOutput(env.limits, shell.outputStore);
    const stopProgress = reportProgress(output, onProgress);
    let outcome: CommandOutcome;
    try {
      outcome = await shell.executor.run({
        command,
        cwd,
        timeoutMs:
          timeoutSeconds === undefined
            ? undefined
            : Math.ceil(timeoutSeconds * 1000),
        signal,
        onOutput: (chunk) => output.append(chunk),
      });
    } catch (error) {
      outcome = {
        kind: 'spawn_failed',
        message: error instanceof Error ? error.message : String(error),
      };
    } finally {
      stopProgress();
    }
    const rendered = await output.finish();
    return formatOutcome(outcome, rendered, timeoutSeconds, cwd);
  };
}

function effectiveTimeout(
  requested: number | undefined,
  hostMaximum: number | undefined,
): number | undefined {
  if (requested === undefined && hostMaximum === undefined) return undefined;
  return Math.min(
    requested ?? Infinity,
    hostMaximum ?? Infinity,
    MAX_TIMER_SECONDS,
  );
}

function reportProgress(
  output: CommandOutput,
  onProgress: ((progress: WorkspaceToolProgress) => void) | undefined,
): () => void {
  if (onProgress === undefined) return () => undefined;
  const startedAt = performance.now();
  const timer = setInterval(() => {
    try {
      onProgress({
        elapsedMs: Math.round(performance.now() - startedAt),
        outputBytes: output.bytes,
      });
    } catch {
      // A failing progress listener must not affect the command.
    }
  }, PROGRESS_INTERVAL_MS);
  return () => clearInterval(timer);
}

function formatOutcome(
  outcome: CommandOutcome,
  rendered: RenderedOutput,
  timeoutSeconds: number | undefined,
  cwd: string,
): WorkspaceToolResult {
  const body = [rendered.content || '(no output)', rendered.note]
    .filter((part) => part !== undefined)
    .join('\n\n');
  switch (outcome.kind) {
    case 'exited':
      return outcome.exitCode === 0
        ? success(body)
        : failure(
            'exit_nonzero',
            `${body}\n\n[Command exited with code ${outcome.exitCode}.]`,
          );
    case 'timed_out': {
      const after =
        timeoutSeconds === undefined ? '' : ` after ${timeoutSeconds} seconds`;
      return failure(
        'timeout',
        `${body}\n\n[Command timed out${after}; it and the processes it started were stopped.]`,
      );
    }
    case 'aborted':
      return failure(
        'aborted',
        `${body}\n\n[Command was cancelled; it and the processes it started were stopped.]`,
      );
    case 'spawn_failed':
      return failure(
        'spawn_failed',
        `The command could not be run: ${outcome.message}`,
      );
    case 'workspace_missing':
      return failure(
        'workspace_missing',
        `The working directory ${cwd} does not exist.`,
      );
  }
}
