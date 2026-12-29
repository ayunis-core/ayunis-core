import fs from 'node:fs/promises';
import path from 'node:path';

import type { RunnerConfig } from '@/config/runner-config';
import { FatalError } from '@/fatal-error';
import { describeError } from '@/log';

const PLUGIN_DATA_DIRECTORY = 'plugin-data';

/** Owner and group may enter; the group may not list. */
const TRAVERSE_ONLY = 0o710;
/** Owner and group may write; new entries keep the group (setgid). */
const SHARED_WITH_GROUP = 0o2770;
const PRIVATE = 0o700;

/**
 * Creates PLUGIN_DATA for each plugin that runs a stdio server:
 * `<state>/plugin-data/<plugin name>`, persistent in the state volume.
 *
 * The plugin user reaches it through the state directory, which its group may
 * enter but not list; the credential and command output in there stay closed
 * to it. The command user's group may not enter the state directory, so
 * commands can't read plugin data. Returns the directory per plugin name.
 */
export async function preparePluginData(
  config: RunnerConfig,
  pluginNames: readonly string[],
): Promise<Map<string, string>> {
  const directories = new Map<string, string>();
  if (pluginNames.length === 0) return directories;
  const group = config.pluginUser?.gid;
  if (config.pluginUser !== undefined) assertSeparatePluginUser(config);
  await restrict(config.stateDirectory, group, TRAVERSE_ONLY);
  const base = path.join(config.stateDirectory, PLUGIN_DATA_DIRECTORY);
  await ensureOwnDirectory(base);
  await restrict(base, group, TRAVERSE_ONLY);
  for (const name of pluginNames) {
    const directory = path.join(base, name);
    await ensureOwnDirectory(directory);
    await restrict(directory, group, SHARED_WITH_GROUP);
    directories.set(name, directory);
  }
  return directories;
}

/**
 * Plugin servers are host-trusted code with their own credentials. They must
 * not run as root or the runner (which could read the runner's credential
 * and use its capabilities), nor as the command user or its group (whose
 * commands could then read the plugins' data).
 */
function assertSeparatePluginUser(config: RunnerConfig): void {
  const user = config.pluginUser;
  if (user === undefined) return;
  const problem = pluginUserProblem(user, config.shell?.commandUser);
  if (problem !== undefined) {
    throw new FatalError(
      `pluginUser (uid ${user.uid}, gid ${user.gid}) ${problem}. Plugin MCP servers need their own unprivileged user and group.`,
    );
  }
}

function pluginUserProblem(
  user: { readonly uid: number; readonly gid: number },
  commandUser: { readonly uid: number; readonly gid: number } | undefined,
): string | undefined {
  if (user.uid === 0) return 'is root (uid 0)';
  if (user.uid === process.getuid?.()) return "is the runner's own user";
  if (user.uid === commandUser?.uid) return 'is the command user';
  if (user.gid === commandUser?.gid) return "has the command user's group";
  return undefined;
}

async function ensureOwnDirectory(directory: string): Promise<void> {
  try {
    await fs.mkdir(directory, { mode: PRIVATE });
  } catch (error) {
    if (!isAlreadyExisting(error)) {
      throw new FatalError(
        `Can't create the plugin data directory ${directory}: ${describeError(error)}`,
        { cause: error },
      );
    }
  }
  const stats = await fs.lstat(directory);
  if (!stats.isDirectory() || stats.uid !== process.getuid?.()) {
    throw new FatalError(
      `${directory} must be a directory that belongs to the runner's user.`,
    );
  }
}

/**
 * Sets the mode, and the group when plugin servers run as their own user.
 * Without one, directories stay private to the runner's user.
 */
async function restrict(
  directory: string,
  group: number | undefined,
  mode: number,
): Promise<void> {
  try {
    if (group === undefined) {
      await fs.chmod(directory, PRIVATE);
      return;
    }
    const stats = await fs.stat(directory);
    if (stats.gid !== group) await fs.chown(directory, stats.uid, group);
    await fs.chmod(directory, mode);
  } catch (error) {
    throw new FatalError(
      `Can't give the plugin user's group (gid ${group}) access to ${directory}: ${describeError(error)}. The runner's user must be a member of that group, as in the image.`,
      { cause: error },
    );
  }
}

function isAlreadyExisting(error: unknown): boolean {
  return (
    typeof error === 'object' &&
    error !== null &&
    'code' in error &&
    error.code === 'EEXIST'
  );
}
