import fs from 'node:fs/promises';

import { FatalError } from '@/fatal-error';
import { describeError } from '@/log';

/**
 * Makes sure `directory` exists, is a real directory owned by the runner's
 * user, and is closed to everyone else (mode 0700). The command user must
 * not be able to read or plant anything in it.
 */
export async function preparePrivateDirectory(
  directory: string,
  purpose: string,
): Promise<void> {
  try {
    await fs.mkdir(directory, { recursive: true, mode: 0o700 });
  } catch (error) {
    throw new FatalError(
      `Can't create the ${purpose} ${directory}: ${describeError(error)}`,
    );
  }
  const stats = await fs.lstat(directory);
  if (!stats.isDirectory()) {
    throw new FatalError(
      `The ${purpose} ${directory} must be a directory, not a symbolic link or file.`,
    );
  }
  const uid = process.getuid?.();
  if (uid !== undefined && stats.uid !== uid) {
    throw new FatalError(
      `The ${purpose} ${directory} belongs to user ${stats.uid}, but the runner runs as user ${uid}. Give it to the runner's user (chown ${uid} ${directory}).`,
    );
  }
  if ((stats.mode & 0o077) !== 0) {
    await fs.chmod(directory, 0o700);
  }
  try {
    await fs.access(directory, fs.constants.W_OK);
  } catch {
    throw new FatalError(
      `The ${purpose} ${directory} is not writable by the runner.`,
    );
  }
}
