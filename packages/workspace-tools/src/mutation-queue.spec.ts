import fs from 'node:fs/promises';
import path from 'node:path';

import { beforeEach, describe, expect, it } from 'vitest';

import { createLocalFileSystem } from './local/local-file-system';
import type { WorkspaceFileSystem } from './operations';
import type { Deferred, ToolSet } from './test-helpers';
import { deferred, readText, tempDir, toolSet } from './test-helpers';

/** Local filesystem whose next write to a file waits for its gate, if set. */
function gatedFileSystem(gates: Map<string, Deferred>): WorkspaceFileSystem {
  const local = createLocalFileSystem();
  return {
    ...local,
    readFile: async (file) => {
      // Widens the read-modify-write window so unserialized edits would
      // lose each other's changes.
      await new Promise((resolve) => setTimeout(resolve, 5));
      return local.readFile(file);
    },
    writeFile: async (file, data) => {
      const gate = gates.get(path.basename(file));
      gates.delete(path.basename(file));
      await gate?.promise;
      await local.writeFile(file, data);
    },
  };
}

const settledWithin = async (promise: Promise<unknown>, ms: number) =>
  Promise.race([
    promise.then(() => true),
    new Promise((resolve) => setTimeout(() => resolve(false), ms)),
  ]);

describe('file mutation queue', () => {
  let workspace: string;
  let gates: Map<string, Deferred>;
  let tools: ToolSet;

  beforeEach(async () => {
    workspace = await tempDir();
    gates = new Map();
    tools = toolSet({
      workingDirectory: workspace,
      fileSystem: gatedFileSystem(gates),
    });
  });

  it('serializes concurrent edits of the same file, also from separate tool sets', async () => {
    const tokens = Array.from({ length: 12 }, (_, i) => `<token${i}>`);
    await fs.writeFile(path.join(workspace, 'f.txt'), tokens.join('\n'));
    const otherRun = toolSet({
      workingDirectory: workspace,
      fileSystem: gatedFileSystem(gates),
    });
    await fs.symlink(
      path.join(workspace, 'f.txt'),
      path.join(workspace, 'alias.txt'),
    );

    const results = await Promise.all(
      tokens.map((token, i) =>
        (i % 2 === 0 ? tools : otherRun).edit.execute({
          path: i % 3 === 0 ? 'alias.txt' : 'f.txt',
          edits: [{ oldText: token, newText: token.toUpperCase() }],
        }),
      ),
    );

    expect(results.filter((result) => result.isError)).toEqual([]);
    expect(await readText(path.join(workspace, 'f.txt'))).toBe(
      tokens.map((token) => token.toUpperCase()).join('\n'),
    );
  });

  it('runs an edit only after a pending write of the same file', async () => {
    await fs.writeFile(path.join(workspace, 'f.txt'), 'original');
    const gate = deferred();
    gates.set('f.txt', gate);

    const write = tools.write.execute({ path: 'f.txt', content: 'written' });
    await new Promise((resolve) => setTimeout(resolve, 20));
    const edit = tools.edit.execute({
      path: 'f.txt',
      edits: [{ oldText: 'written', newText: 'edited' }],
    });
    await new Promise((resolve) => setTimeout(resolve, 30));
    gate.resolve();
    const results = await Promise.all([write, edit]);

    expect(results.map((result) => result.isError)).toEqual([false, false]);
    expect(await readText(path.join(workspace, 'f.txt'))).toBe('edited');
  });

  it('lets mutations of different files proceed independently', async () => {
    const gate = deferred();
    gates.set('slow.txt', gate);

    const slow = tools.write.execute({ path: 'slow.txt', content: 'slow' });
    const fast = await tools.write.execute({ path: 'fast.txt', content: 'x' });

    expect(fast.isError).toBe(false);
    expect(await settledWithin(slow, 20)).toBe(false);
    gate.resolve();
    expect((await slow).isError).toBe(false);
  });

  it('returns on abort but keeps the file locked until the write has settled', async () => {
    const gate = deferred();
    gates.set('f.txt', gate);
    const controller = new AbortController();

    const first = tools.write.execute(
      { path: 'f.txt', content: 'first' },
      { signal: controller.signal },
    );
    await new Promise((resolve) => setTimeout(resolve, 20));
    controller.abort();
    const aborted = await first;
    const second = tools.write.execute({ path: 'f.txt', content: 'second' });

    expect(aborted).toMatchObject({ isError: true, errorCode: 'aborted' });
    expect(await settledWithin(second, 30)).toBe(false);
    gate.resolve();
    expect((await second).isError).toBe(false);
    expect(await readText(path.join(workspace, 'f.txt'))).toBe('second');
  });

  it('does not write when aborted before its turn', async () => {
    await fs.writeFile(path.join(workspace, 'f.txt'), 'original');
    const gate = deferred();
    gates.set('f.txt', gate);
    const controller = new AbortController();

    const blocking = tools.write.execute({
      path: 'f.txt',
      content: 'blocking',
    });
    const queued = tools.edit.execute(
      {
        path: 'f.txt',
        edits: [{ oldText: 'blocking', newText: 'edited' }],
      },
      { signal: controller.signal },
    );
    controller.abort();
    expect((await queued).errorCode).toBe('aborted');
    gate.resolve();
    await blocking;
    await new Promise((resolve) => setTimeout(resolve, 20));

    expect(await readText(path.join(workspace, 'f.txt'))).toBe('blocking');
  });

  describe('when a parent turns into an escaping link while a mutation waits', () => {
    let outside: string;
    let release: Deferred;
    let holder: ToolSet;

    beforeEach(async () => {
      outside = await tempDir();
      release = deferred();
      const local = createLocalFileSystem();
      let held = false;
      // The first write completes, then keeps the file's queue slot.
      holder = toolSet({
        workingDirectory: workspace,
        fileSystem: {
          ...local,
          writeFile: async (file, data) => {
            await local.writeFile(file, data);
            if (!held) {
              held = true;
              await release.promise;
            }
          },
        },
      });
    });

    const swapParentForLink = async () => {
      await fs.rename(path.join(workspace, 'dir'), path.join(workspace, 'old'));
      await fs.symlink(outside, path.join(workspace, 'dir'));
    };

    it('refuses a queued write and creates nothing outside', async () => {
      const first = holder.write.execute({
        path: 'dir/sub/f.txt',
        content: '1',
      });
      await new Promise((resolve) => setTimeout(resolve, 20));
      const queued = holder.write.execute({
        path: 'dir/sub/f.txt',
        content: '2',
      });
      await new Promise((resolve) => setTimeout(resolve, 20));
      await swapParentForLink();
      release.resolve();

      expect((await first).isError).toBe(false);
      expect((await queued).errorCode).toBe('path_not_allowed');
      expect(await fs.readdir(outside)).toEqual([]);
    });

    it('refuses a queued edit and leaves the outside file alone', async () => {
      await fs.mkdir(path.join(workspace, 'dir'));
      await fs.writeFile(path.join(outside, 'f.txt'), 'outside');
      const first = holder.write.execute({
        path: 'dir/f.txt',
        content: 'inside',
      });
      await new Promise((resolve) => setTimeout(resolve, 20));
      const queued = holder.edit.execute({
        path: 'dir/f.txt',
        edits: [{ oldText: 'side', newText: 'SIDE' }],
      });
      await new Promise((resolve) => setTimeout(resolve, 20));
      await swapParentForLink();
      release.resolve();

      expect((await first).isError).toBe(false);
      expect((await queued).errorCode).toBe('path_not_allowed');
      expect(await readText(path.join(outside, 'f.txt'))).toBe('outside');
    });
  });
});
