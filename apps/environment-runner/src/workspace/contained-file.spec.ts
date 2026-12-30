import { execFileSync } from 'node:child_process';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';

import { afterEach, describe, expect, it } from 'vitest';

import { readContainedFile } from './contained-file';

let directory: string | undefined;

afterEach(async () => {
  if (directory) await fs.rm(directory, { recursive: true, force: true });
});

describe('readContainedFile', () => {
  // A command can leave a FIFO named AGENTS.md; the next start reads it.
  it('refuses a FIFO instead of waiting for a writer', async () => {
    directory = await fs.realpath(
      await fs.mkdtemp(path.join(os.tmpdir(), 'contained-file-')),
    );
    const fifo = path.join(directory, 'AGENTS.md');
    execFileSync('/usr/bin/mkfifo', [fifo]);

    const result = await Promise.race([
      readContainedFile(directory, fifo, 1024),
      new Promise((resolve) => setTimeout(() => resolve('hung'), 1000).unref()),
    ]);

    expect(result).toEqual({
      kind: 'invalid',
      reason: 'It is not a regular file.',
    });
  });
});
