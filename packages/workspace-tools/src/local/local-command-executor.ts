import type { ChildProcess } from 'node:child_process';
import { spawn } from 'node:child_process';
import fs from 'node:fs/promises';
import { constants as osConstants } from 'node:os';

import type {
  CommandExecutor,
  CommandOutcome,
  CommandRequest,
} from '../operations';

/** Used unless the environment policy provides PATH. */
export const DEFAULT_COMMAND_PATH =
  '/usr/local/sbin:/usr/local/bin:/usr/sbin:/usr/bin:/sbin:/bin';

/**
 * After the shell exits, output from processes still holding its pipes is
 * read until it pauses this long, for at most DRAIN_MAX_MS. Then the
 * remaining processes are stopped.
 */
const DRAIN_IDLE_MS = 200;
const DRAIN_MAX_MS = 2000;

export interface CommandEnvironmentPolicy {
  /** Names of variables copied from this process's environment, if set. */
  readonly inherit?: readonly string[];
  /** Variables set for every command; they win over inherited ones. */
  readonly set?: Readonly<Record<string, string>>;
}

export interface LocalCommandExecutorOptions {
  /** Defaults to /bin/bash. Commands run as `<shell> -c <command>`. */
  readonly shell?: string;
  /** Runs commands as this OS user. Requires the process to be privileged. */
  readonly user?: { readonly uid: number; readonly gid: number };
  /**
   * The complete environment of a command. Nothing else of this process's
   * environment is passed on.
   */
  readonly environment?: CommandEnvironmentPolicy;
}

/**
 * Runs commands as local processes. Each command gets its own process group,
 * which is killed on timeout, on cancellation and when the command ends.
 * This is not a sandbox: commands have the permissions of this process or of
 * the configured user.
 */
export function createLocalCommandExecutor(
  options: LocalCommandExecutorOptions = {},
): CommandExecutor {
  const shell = options.shell ?? '/bin/bash';
  const env = commandEnvironment(options.environment ?? {});
  return {
    run: async (request) => {
      if (request.signal?.aborted) return { kind: 'aborted' };
      if (!(await isDirectory(request.cwd))) {
        return { kind: 'workspace_missing' };
      }
      let child: ChildProcess;
      try {
        child = spawn(shell, ['-c', request.command], {
          cwd: request.cwd,
          env,
          uid: options.user?.uid,
          gid: options.user?.gid,
          detached: true,
          stdio: ['ignore', 'pipe', 'pipe'],
        });
      } catch (error) {
        return { kind: 'spawn_failed', message: describeError(error) };
      }
      return supervise(child, request);
    },
  };
}

function commandEnvironment(
  policy: CommandEnvironmentPolicy,
): Record<string, string> {
  const env: Record<string, string> = { PATH: DEFAULT_COMMAND_PATH };
  for (const name of policy.inherit ?? []) {
    const value = process.env[name];
    if (value !== undefined) env[name] = value;
  }
  return { ...env, ...policy.set };
}

async function isDirectory(path: string): Promise<boolean> {
  try {
    return (await fs.stat(path)).isDirectory();
  } catch {
    return false;
  }
}

function describeError(error: unknown): string {
  return error instanceof Error ? error.message : String(error);
}

function supervise(
  child: ChildProcess,
  request: CommandRequest,
): Promise<CommandOutcome> {
  return new Promise((resolve) => {
    new ProcessSupervisor(child, request, resolve).start();
  });
}

class ProcessSupervisor {
  private stopReason: 'timed_out' | 'aborted' | undefined;
  private exitCode: number | undefined;
  private done = false;
  private readonly timers: NodeJS.Timeout[] = [];
  private idleTimer: NodeJS.Timeout | undefined;
  private readonly onAbort = () => this.stop('aborted');

  constructor(
    private readonly child: ChildProcess,
    private readonly request: CommandRequest,
    private readonly resolve: (outcome: CommandOutcome) => void,
  ) {}

  start(): void {
    const onData = (chunk: Buffer) => {
      if (this.done) return;
      this.request.onOutput(chunk);
      this.idleTimer?.refresh();
    };
    this.child.stdout?.on('data', onData);
    this.child.stderr?.on('data', onData);
    this.child.once('error', (error) => {
      if (this.child.pid === undefined) {
        this.finish({ kind: 'spawn_failed', message: describeError(error) });
      }
    });
    this.child.once('exit', (code, signal) => {
      this.exitCode = code ?? signalExitCode(signal);
      this.idleTimer = setTimeout(() => this.settle(), DRAIN_IDLE_MS);
      this.timers.push(setTimeout(() => this.settle(), DRAIN_MAX_MS));
    });
    this.child.once('close', () => this.settle());
    if (this.request.timeoutMs !== undefined) {
      const timeoutMs = this.request.timeoutMs;
      this.timers.push(setTimeout(() => this.stop('timed_out'), timeoutMs));
    }
    this.request.signal?.addEventListener('abort', this.onAbort, {
      once: true,
    });
    if (this.request.signal?.aborted) this.stop('aborted');
  }

  private stop(reason: 'timed_out' | 'aborted'): void {
    if (this.exitCode !== undefined) {
      // The command itself has ended; only leftover output was pending.
      this.settle();
      return;
    }
    this.stopReason ??= reason;
    killGroup(this.child);
  }

  private settle(): void {
    this.finish(
      this.stopReason !== undefined
        ? { kind: this.stopReason }
        : { kind: 'exited', exitCode: this.exitCode ?? 1 },
    );
  }

  private finish(outcome: CommandOutcome): void {
    if (this.done) return;
    this.done = true;
    for (const timer of this.timers) clearTimeout(timer);
    if (this.idleTimer !== undefined) clearTimeout(this.idleTimer);
    this.request.signal?.removeEventListener('abort', this.onAbort);
    // Also stops background processes the command left behind.
    killGroup(this.child);
    this.child.stdout?.destroy();
    this.child.stderr?.destroy();
    this.resolve(outcome);
  }
}

function signalExitCode(signal: NodeJS.Signals | null): number {
  if (signal === null) return 1;
  return 128 + osConstants.signals[signal];
}

function killGroup(child: ChildProcess): void {
  if (child.pid === undefined) return;
  try {
    process.kill(-child.pid, 'SIGKILL');
  } catch {
    // The group is already gone.
  }
}
