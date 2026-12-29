import type { Stats } from 'node:fs';
import { constants } from 'node:fs';
import type { FileHandle } from 'node:fs/promises';
import fs from 'node:fs/promises';

import type { FileKind, WorkspaceFileSystem } from '../operations';

const CHUNK_BYTES = 64 * 1024;
// The tools only open canonical paths; refusing a final symbolic link keeps
// a link swapped in after the path check from redirecting the I/O. Opening
// without blocking keeps a FIFO swapped in for a file from hanging the open
// (and a thread of the filesystem pool); anything but a regular file is then
// refused.
const OPEN_FLAGS = constants.O_NOFOLLOW | constants.O_NONBLOCK;

/**
 * Filesystem operations on the local disk with the permissions of the
 * current process.
 */
export function createLocalFileSystem(): WorkspaceFileSystem {
  return {
    realpath: (path) => fs.realpath(path),
    stat: async (path) => {
      const stats = await fs.lstat(path);
      return { kind: kindOf(stats), size: stats.size };
    },
    readFile: async (path) => {
      const handle = await openRegularFile(path, constants.O_RDONLY);
      try {
        return await handle.readFile();
      } finally {
        await handle.close();
      }
    },
    readStream: (path) => readChunks(path),
    writeFile: async (path, data) => {
      const handle = await openRegularFile(
        path,
        constants.O_WRONLY | constants.O_CREAT | constants.O_TRUNC,
        0o666,
      );
      try {
        await handle.writeFile(data);
      } finally {
        await handle.close();
      }
    },
    mkdir: async (path) => {
      await fs.mkdir(path, { recursive: true });
    },
  };
}

async function openRegularFile(
  path: string,
  flags: number,
  mode?: number,
): Promise<FileHandle> {
  const handle = await fs.open(path, flags | OPEN_FLAGS, mode);
  let regular = false;
  try {
    regular = (await handle.stat()).isFile();
  } finally {
    if (!regular) await handle.close();
  }
  if (!regular) {
    throw new Error(`${path} is not a regular file.`);
  }
  return handle;
}

async function* readChunks(path: string): AsyncGenerator<Uint8Array> {
  const handle = await openRegularFile(path, constants.O_RDONLY);
  try {
    // A file that keeps growing (a log being written) is read up to its size
    // at opening; files reporting size 0, such as /proc files, until EOF.
    const size = (await handle.stat()).size;
    let remaining = size > 0 ? size : Infinity;
    while (remaining > 0) {
      const length = Math.min(CHUNK_BYTES, remaining);
      const buffer = Buffer.alloc(length);
      const { bytesRead } = await handle.read(buffer, 0, length, null);
      if (bytesRead === 0) return;
      remaining -= bytesRead;
      yield buffer.subarray(0, bytesRead);
    }
  } finally {
    await handle.close();
  }
}

function kindOf(stats: Stats): FileKind {
  if (stats.isSymbolicLink()) return 'symlink';
  if (stats.isFile()) return 'file';
  if (stats.isDirectory()) return 'directory';
  return 'other';
}
