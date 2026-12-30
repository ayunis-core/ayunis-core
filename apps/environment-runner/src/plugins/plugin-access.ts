import fs from 'node:fs/promises';
import path from 'node:path';

import { describeError } from '@/log';
import { isWithin } from '@/paths';
import { isOnReadOnlyMount, type MountEntry } from '@/security/mount-info';

const MAX_ENTRIES = 200_000;

export interface CommandUser {
  readonly uid: number;
  readonly gid: number;
}

/**
 * Undefined when commands can't change the plugin, otherwise why it must not
 * be loaded: a command that rewrites plugin code would run it as the plugin
 * user, with the plugins' credentials and data.
 *
 * Decided from ownership, mode bits and mount flags rather than by running a
 * command, so nothing the command user controls takes part in the check.
 * Every file and directory of the plugin counts, links followed, and every
 * directory above them: the command user may change what it owns (chmod) and
 * what is writable for everyone or for a group, unless the mount is
 * read-only. Any group counts because with a POSIX ACL the group bits are the
 * ACL mask, which must allow writing for any named user or group to write.
 */
export async function commandAccessProblem(
  root: string,
  commandUser: CommandUser,
  mounts: readonly MountEntry[],
): Promise<string | undefined> {
  const walk = new ChangeabilityWalk((canonical, stats) => {
    if (isOnReadOnlyMount(canonical, mounts)) return false;
    return stats.uid === commandUser.uid || (stats.mode & 0o022) !== 0;
  });
  try {
    const changeable = await walk.find(root);
    return changeable === undefined
      ? undefined
      : `Commands run by the AI could change this plugin: the command user can change ${changeable}. Mount plugins read-only.`;
  } catch (error) {
    return `Can't check whether commands run by the AI could change this plugin: ${describeError(error)}`;
  }
}

/**
 * Undefined unless a file or directory of the plugin (links followed) lies
 * in the working directory, whose files the AI's `write` and `edit` can
 * change when files are read-write, also with the shell off.
 */
export async function workingDirectoryAccessProblem(
  root: string,
  canonicalWorkingDirectory: string,
): Promise<string | undefined> {
  const walk = new ChangeabilityWalk((canonical) =>
    isWithin(canonicalWorkingDirectory, canonical),
  );
  try {
    const changeable = await walk.find(root);
    return changeable === undefined
      ? undefined
      : `The AI's file tools could change this plugin: they can change ${changeable} in the working directory. Keep plugin files outside the working directory.`;
  } catch (error) {
    return `Can't check whether the AI's file tools could change this plugin: ${describeError(error)}`;
  }
}

class ChangeabilityWalk {
  /** Paths whose own permissions were checked. */
  private readonly checked = new Set<string>();
  /** Paths whose contents were walked; an ancestor is checked, not walked. */
  private readonly walked = new Set<string>();
  private entries = 0;

  constructor(
    private readonly isChangeable: (
      canonical: string,
      stats: { uid: number; gid: number; mode: number },
    ) => boolean,
  ) {}

  /** The first changeable path in or above `root`, or undefined. */
  async find(root: string): Promise<string | undefined> {
    return (await this.ancestors(root)) ?? (await this.tree(root, root));
  }

  private async tree(entry: string, root: string): Promise<string | undefined> {
    const canonical = await fs.realpath(entry);
    if (this.walked.has(canonical)) return undefined;
    this.walked.add(canonical);
    if (++this.entries > MAX_ENTRIES) {
      throw new Error(`it has more than ${MAX_ENTRIES} files`);
    }
    const stats = await fs.stat(canonical);
    this.checked.add(canonical);
    if (this.isChangeable(canonical, stats)) return canonical;
    if (!isWithin(root, canonical)) {
      const above = await this.ancestors(canonical);
      if (above !== undefined) return above;
    }
    if (!stats.isDirectory()) return undefined;
    for (const name of await fs.readdir(canonical)) {
      const found = await this.tree(path.join(canonical, name), root);
      if (found !== undefined) return found;
    }
    return undefined;
  }

  private async ancestors(canonical: string): Promise<string | undefined> {
    let directory = path.dirname(canonical);
    for (;;) {
      if (!this.checked.has(directory)) {
        this.checked.add(directory);
        if (this.isChangeable(directory, await fs.stat(directory))) {
          return directory;
        }
      }
      const parent = path.dirname(directory);
      if (parent === directory) return undefined;
      directory = parent;
    }
  }
}
