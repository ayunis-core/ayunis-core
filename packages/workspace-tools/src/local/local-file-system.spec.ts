import { execFileSync } from 'node:child_process';
import path from 'node:path';

import { describe, expect, it } from 'vitest';

import { tempDir } from '../test-helpers';
import { createLocalFileSystem } from './local-file-system';

const HUNG = Symbol('hung');

function withinSecond<T>(operation: Promise<T>): Promise<T | typeof HUNG> {
  return Promise.race([
    operation,
    new Promise<typeof HUNG>((resolve) =>
      setTimeout(() => resolve(HUNG), 1000).unref(),
    ),
  ]);
}

async function drain(stream: AsyncIterable<Uint8Array>): Promise<number> {
  let bytes = 0;
  for await (const chunk of stream) bytes += chunk.length;
  return bytes;
}

describe('createLocalFileSystem', () => {
  // A command can swap a checked file for a FIFO before the tool opens it.
  it('refuses a FIFO in place of a file instead of blocking on it', async () => {
    const directory = await tempDir();
    const fileSystem = createLocalFileSystem();
    const operations: ((fifo: string) => Promise<unknown>)[] = [
      (fifo: string) => fileSystem.readFile(fifo),
      (fifo: string) => drain(fileSystem.readStream(fifo)),
      (fifo: string) => fileSystem.writeFile(fifo, Buffer.from('x')),
    ];

    const outcomes = [];
    for (const [index, operation] of operations.entries()) {
      // One FIFO each: a reader and a writer on the same one would meet.
      const fifo = path.join(directory, `swapped-${index}`);
      execFileSync('/usr/bin/mkfifo', [fifo]);
      outcomes.push(
        await withinSecond(operation(fifo)).then(
          (value) => (value === HUNG ? 'hung' : 'succeeded'),
          () => 'refused',
        ),
      );
    }

    expect(outcomes).toEqual(['refused', 'refused', 'refused']);
  });
});
