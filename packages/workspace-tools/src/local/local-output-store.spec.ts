import fs from 'node:fs/promises';
import path from 'node:path';

import { describe, expect, it } from 'vitest';

import { tempDir } from '../test-helpers';
import { createLocalOutputStore } from './local-output-store';

describe('createLocalOutputStore', () => {
  it('keeps at most keepFiles completed outputs and never prunes one still being written', async () => {
    const directory = path.join(await tempDir(), 'output');
    const store = createLocalOutputStore({ directory, keepFiles: 1 });

    const tick = () => new Promise((resolve) => setTimeout(resolve, 5));
    const running = store.create();
    running.write(Buffer.from('long-running'));
    await tick();
    const first = store.create();
    await tick();
    const done = [first, store.create()];
    for (const sink of done) sink.write(Buffer.from('short'));
    const closed = await Promise.all(done.map((sink) => sink.close()));
    const stillRunning = await running.close();

    expect(closed.map((stored) => stored.kind)).toEqual(['saved', 'saved']);
    if (stillRunning.kind !== 'saved') throw new Error('not saved');
    expect(await fs.readFile(stillRunning.path, 'utf-8')).toBe('long-running');
    expect(await fs.readdir(directory)).toEqual([
      path.basename(stillRunning.path),
    ]);
  });

  it('orders retention by completion, so a long-running output outlives older completions', async () => {
    const directory = path.join(await tempDir(), 'output');
    const store = createLocalOutputStore({ directory, keepFiles: 2 });
    const tick = () => new Promise((resolve) => setTimeout(resolve, 15));
    const save = async (sink: ReturnType<typeof store.create>) => {
      const stored = await sink.close();
      if (stored.kind !== 'saved') throw new Error('not saved');
      await tick();
      return stored.path;
    };

    const created = (output: string) => {
      const sink = store.create();
      sink.write(Buffer.from(output));
      return sink;
    };

    // Prints early, then stays quiet until after the others have completed.
    const longRunning = created('early output');
    await tick();
    for (const sink of [created('a'), created('b')]) await save(sink);
    const longRunningPath = await save(longRunning);
    const latest = await save(created('c'));

    const remaining = await fs.readdir(directory);
    expect(remaining).toHaveLength(2);
    expect(remaining).toEqual(
      expect.arrayContaining([
        path.basename(longRunningPath),
        path.basename(latest),
      ]),
    );
  });

  it('stops storing at its size limit', async () => {
    const directory = path.join(await tempDir(), 'output');
    const store = createLocalOutputStore({ directory, maxBytes: 4 });

    const sink = store.create();
    sink.write(Buffer.from('abc'));
    sink.write(Buffer.from('def'));
    const stored = await sink.close();

    expect(stored).toMatchObject({ kind: 'saved', cappedAtBytes: 4 });
    if (stored.kind === 'saved') {
      expect(await fs.readFile(stored.path, 'utf-8')).toBe('abcd');
    }
  });
});
