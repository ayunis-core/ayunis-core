import { randomBytes } from 'node:crypto';
import type { WriteStream } from 'node:fs';
import { createWriteStream, mkdirSync } from 'node:fs';
import fs from 'node:fs/promises';
import path from 'node:path';
import { finished } from 'node:stream/promises';

import type { OutputSink, OutputStore, StoredOutput } from '../operations';

const FILE_PATTERN = /^bash-output-\d+-[0-9a-f]+\.log$/;

export interface LocalOutputStoreOptions {
  /**
   * Absolute directory for stored output. The `read` tool may open it, so
   * it must not contain anything else the model should not read. Use one
   * store per directory: a store only knows its own outputs in progress.
   */
  readonly directory: string;
  /** Per command; output beyond it is not stored. Defaults to 64 MiB. */
  readonly maxBytes?: number;
  /**
   * Completed outputs kept; those completed earlier are deleted. Defaults
   * to 20.
   */
  readonly keepFiles?: number;
}

/** Stores full command output as files on the local disk. */
export function createLocalOutputStore(
  options: LocalOutputStoreOptions,
): OutputStore {
  const directory = path.resolve(options.directory);
  const maxBytes = options.maxBytes ?? 64 * 1024 * 1024;
  const keepFiles = options.keepFiles ?? 20;
  for (const [name, value] of Object.entries({ maxBytes, keepFiles })) {
    if (!Number.isInteger(value) || value < 1) {
      throw new Error(`${name} must be a positive integer, got ${value}.`);
    }
  }
  // Outputs still being written are never pruned, however old.
  const active = new Set<string>();
  return {
    directory,
    create: () => new LocalOutputSink(directory, maxBytes, keepFiles, active),
  };
}

class LocalOutputSink implements OutputSink {
  private readonly path: string;
  private readonly stream: WriteStream | undefined;
  private openError: string | undefined;
  private written = 0;
  private capped = false;

  constructor(
    private readonly directory: string,
    private readonly maxBytes: number,
    private readonly keepFiles: number,
    private readonly active: Set<string>,
  ) {
    this.path = path.join(
      directory,
      `bash-output-${Date.now()}-${randomBytes(4).toString('hex')}.log`,
    );
    active.add(this.path);
    try {
      mkdirSync(directory, { recursive: true, mode: 0o700 });
      this.stream = createWriteStream(this.path, { flags: 'wx', mode: 0o600 });
      // Errors surface in close(); without a listener they would crash.
      this.stream.on('error', () => undefined);
    } catch (error) {
      this.openError = error instanceof Error ? error.message : String(error);
    }
  }

  write(chunk: Uint8Array): void {
    if (this.stream === undefined || this.capped) return;
    const room = this.maxBytes - this.written;
    const part = chunk.length > room ? chunk.subarray(0, room) : chunk;
    this.stream.write(part);
    this.written += part.length;
    if (part.length < chunk.length) this.capped = true;
  }

  async close(): Promise<StoredOutput> {
    try {
      return await this.finishFile();
    } finally {
      this.active.delete(this.path);
    }
  }

  private async finishFile(): Promise<StoredOutput> {
    if (this.stream === undefined) {
      return { kind: 'failed', message: this.openError ?? 'not opened' };
    }
    try {
      this.stream.end();
      await finished(this.stream);
    } catch (error) {
      return {
        kind: 'failed',
        message: error instanceof Error ? error.message : String(error),
      };
    }
    await this.markCompleted();
    await this.pruneOldFiles();
    return {
      kind: 'saved',
      path: this.path,
      cappedAtBytes: this.capped ? this.maxBytes : undefined,
    };
  }

  /** A quiet command's last write may be long before it ends. */
  private async markCompleted(): Promise<void> {
    const now = new Date();
    await fs.utimes(this.path, now, now).catch(() => undefined);
  }

  /**
   * Keeps the outputs completed last (by modification time, which
   * markCompleted sets). Ordering by completion, not creation,
   * keeps a long-running command's output from counting as old the moment
   * it is saved.
   */
  private async pruneOldFiles(): Promise<void> {
    try {
      const files = (await fs.readdir(this.directory))
        .filter((name) => FILE_PATTERN.test(name))
        .map((name) => path.join(this.directory, name))
        .filter((file) => !this.active.has(file));
      const completed = await completionOrder(files);
      // This output is still marked active and counts as one of the kept.
      const keepOthers = this.keepFiles - 1;
      const excess = completed.slice(
        0,
        Math.max(0, completed.length - keepOthers),
      );
      await Promise.all(excess.map((file) => fs.rm(file, { force: true })));
    } catch {
      // Pruning is best effort; the stored output itself is complete.
    }
  }
}

async function completionOrder(files: readonly string[]): Promise<string[]> {
  const stats = await Promise.allSettled(files.map((file) => fs.stat(file)));
  return files
    .flatMap((file, index) => {
      const stat = stats[index];
      return stat.status === 'fulfilled'
        ? [{ file, completedAt: stat.value.mtimeMs }]
        : [];
    })
    .sort(
      (a, b) => a.completedAt - b.completedAt || a.file.localeCompare(b.file),
    )
    .map(({ file }) => file);
}
