import fs from 'node:fs/promises';
import path from 'node:path';

import {
  type CommandExecutor,
  createLocalCommandExecutor,
  createLocalFileSystem,
  createLocalOutputStore,
  createWorkspaceTools,
  type WorkspaceFileSystem,
  type WorkspaceTool,
} from '@ayunis/workspace-tools';

import type { RunnerConfig, ShellConfig } from '@/config/runner-config';
import {
  createCommandUserFileSystem,
  type RunnerEntry,
  type RunnerFileSystem,
} from '@/file-helper/command-user-file-system';

const COMMAND_OUTPUT_DIRECTORY = 'command-output';

/** Where the full output of truncated commands is kept, readable by `read`. */
export function commandOutputDirectory(stateDirectory: string): string {
  return path.join(stateDirectory, COMMAND_OUTPUT_DIRECTORY);
}

/** Runs commands as the command user with only the allowlisted variables. */
export function createCommandExecutor(shell: ShellConfig): CommandExecutor {
  return createLocalCommandExecutor({
    user: shell.commandUser,
    environment: shell.environment,
  });
}

/**
 * How the file tools reach the disk. With the shell off, nothing changes the
 * working directory behind their back and the runner opens files itself.
 * With the shell on, a file helper does it as the command user (started with
 * `entry`), except in the command output directory and the plugins'
 * canonical `skillDirectories`, which commands can't change.
 */
export async function createRunnerFileSystem(
  config: RunnerConfig,
  entry: RunnerEntry,
  skillDirectories: readonly string[] = [],
): Promise<RunnerFileSystem> {
  if (config.shell === undefined) {
    return { ...createLocalFileSystem(), close: () => Promise.resolve() };
  }
  const outputDirectory = commandOutputDirectory(config.stateDirectory);
  return createCommandUserFileSystem({
    entry,
    user: config.shell.commandUser,
    runnerDirectories: [
      outputDirectory,
      await fs.realpath(outputDirectory),
      ...skillDirectories,
    ],
  });
}

/**
 * The built-in tools within the host's limits: `read` always, `write` and
 * `edit` only with files read-write, `bash` only with the shell on. `read`
 * may also open `skillDirectories`, the plugins' canonical skill directories.
 */
export function createRunnerTools(
  config: RunnerConfig,
  executor: CommandExecutor | undefined,
  fileSystem: WorkspaceFileSystem,
  skillDirectories: readonly string[] = [],
): WorkspaceTool[] {
  const shell = config.shell;
  return createWorkspaceTools({
    workingDirectory: config.workingDirectory,
    fileSystem: withPinnedDirectories(fileSystem, skillDirectories),
    readOnly: config.files === 'read-only',
    readOnlyDirectories: skillDirectories,
    shell:
      shell === undefined || executor === undefined
        ? undefined
        : {
            executor,
            allowedCommands: shell.allowedCommands,
            forbiddenCommands: shell.forbiddenCommands,
            maxTimeoutSeconds: shell.maxTimeoutSeconds,
            outputStore: createLocalOutputStore({
              directory: commandOutputDirectory(config.stateDirectory),
            }),
          },
  });
}

/**
 * `read` resolves its read-only directories again on every call. Someone who
 * can replace a plugin's skill directory, or one above it, with a symbolic
 * link would otherwise move that root, for example into the state directory.
 * Answering with the canonical path found at start keeps the root in place;
 * a file reached through a replaced directory then resolves outside it.
 */
function withPinnedDirectories(
  fileSystem: WorkspaceFileSystem,
  canonicalDirectories: readonly string[],
): WorkspaceFileSystem {
  const pinned = new Set(canonicalDirectories);
  return {
    ...fileSystem,
    realpath: (target) =>
      pinned.has(target)
        ? Promise.resolve(target)
        : fileSystem.realpath(target),
  };
}
