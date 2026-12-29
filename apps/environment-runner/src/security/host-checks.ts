import fs from 'node:fs/promises';

import type { CommandExecutor } from '@ayunis/workspace-tools';

import type { RunnerConfig, ShellConfig } from '@/config/runner-config';
import { FatalError } from '@/fatal-error';
import { describeError } from '@/log';
import { isWithin } from '@/paths';
import { parseMountInfo, writableMountsUnder } from './mount-info';

const PROBE_TIMEOUT_MS = 10_000;

export interface HostCheckDependencies {
  readonly executor: CommandExecutor | undefined;
  readonly readMountInfo?: () => Promise<string>;
}

/**
 * Refuses to start when the host setup would let the AI do more than the
 * configuration allows: commands as the runner's own user or as root, a
 * "read-only" working directory the shell can still change, or a state
 * directory inside the working directory.
 */
export async function checkHostSetup(
  config: RunnerConfig,
  dependencies: HostCheckDependencies,
): Promise<void> {
  const workingDirectory = await canonicalWorkingDirectory(config);
  const stateDirectory = await fs.realpath(config.stateDirectory);
  if (
    isWithin(workingDirectory, stateDirectory) ||
    isWithin(stateDirectory, workingDirectory)
  ) {
    throw new FatalError(
      `The state directory ${config.stateDirectory} and the working directory ${config.workingDirectory} must not contain each other.`,
    );
  }
  if (config.shell === undefined || dependencies.executor === undefined) return;
  assertSeparateCommandUser(config.shell);
  await probeCommandUser(
    config.shell,
    dependencies.executor,
    workingDirectory,
    stateDirectory,
  );
  if (config.files === 'read-only') {
    await assertReadOnlyMount(
      workingDirectory,
      dependencies.readMountInfo ?? readOwnMountInfo,
    );
  }
}

async function canonicalWorkingDirectory(
  config: RunnerConfig,
): Promise<string> {
  try {
    const canonical = await fs.realpath(config.workingDirectory);
    if ((await fs.stat(canonical)).isDirectory()) return canonical;
  } catch {
    // Reported below.
  }
  throw new FatalError(
    `The working directory ${config.workingDirectory} does not exist or is not a directory. Mount it, for example with -v /srv/files:${config.workingDirectory}.`,
  );
}

function assertSeparateCommandUser(shell: ShellConfig): void {
  const { uid } = shell.commandUser;
  if (uid === 0) {
    throw new FatalError(
      'shell.commandUser must not be root (uid 0): commands could read the runner credential.',
    );
  }
  if (uid === process.getuid?.()) {
    throw new FatalError(
      `shell.commandUser (uid ${uid}) is the runner's own user: commands could read the runner credential. Use a separate unprivileged user.`,
    );
  }
}

// bash may print warnings first, for example about a locale in LANG or
// LC_ALL the host doesn't have; only this line carries the result.
const PROBE_UID_PREFIX = 'command-user-uid=';

/**
 * Runs one command as the command user. It must run as that user and must
 * not be able to enter the state directory.
 */
async function probeCommandUser(
  shell: ShellConfig,
  executor: CommandExecutor,
  workingDirectory: string,
  stateDirectory: string,
): Promise<void> {
  let output = '';
  const outcome = await executor.run({
    command: `echo "${PROBE_UID_PREFIX}$(id -u)" && test ! -x ${shellQuote(stateDirectory)} && test ! -r ${shellQuote(stateDirectory)}`,
    cwd: workingDirectory,
    timeoutMs: PROBE_TIMEOUT_MS,
    onOutput: (chunk) => {
      output += Buffer.from(chunk).toString('utf8');
    },
  });
  const { uid } = shell.commandUser;
  if (outcome.kind === 'spawn_failed') {
    throw new FatalError(
      `Can't run commands as user ${uid} in ${workingDirectory}: ${outcome.message}. The command user needs access to the working directory, and the runner needs the SETUID, SETGID and KILL capabilities (Docker's defaults); don't drop them and don't set no-new-privileges.`,
    );
  }
  const reported = new RegExp(`^${PROBE_UID_PREFIX}(\\d+)$`, 'm').exec(output);
  if (outcome.kind !== 'exited' || reported?.[1] !== String(uid)) {
    throw new FatalError(
      `The command user check failed (${outcome.kind}): expected commands to run as user ${uid}, got "${output.trim()}".`,
    );
  }
  if (outcome.exitCode !== 0) {
    throw new FatalError(
      `The command user ${uid} can access the state directory ${stateDirectory}. Restrict it to the runner's user (chmod 700).`,
    );
  }
}

async function assertReadOnlyMount(
  workingDirectory: string,
  readMountInfo: () => Promise<string>,
): Promise<void> {
  let mounts;
  try {
    mounts = parseMountInfo(await readMountInfo());
  } catch (error) {
    throw new FatalError(
      `Can't verify that the working directory is mounted read-only (${describeError(error)}). With files read-only and the shell on, the runner needs Linux mount information.`,
    );
  }
  const writable = writableMountsUnder(workingDirectory, mounts);
  if (writable.length > 0) {
    throw new FatalError(
      `files is read-only and the shell is on, but commands could change files in ${writable.join(', ')}. Mount the working directory read-only (docker run -v /srv/files:${workingDirectory}:ro), turn the shell off, or set files to read-write.`,
    );
  }
}

function readOwnMountInfo(): Promise<string> {
  return fs.readFile('/proc/self/mountinfo', 'utf8');
}

function shellQuote(value: string): string {
  return "'" + value.replaceAll("'", "'\\''") + "'";
}
