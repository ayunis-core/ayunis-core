import { describe, expect, it } from 'vitest';

import { createLocalCommandExecutor } from '../local/local-command-executor';
import type { OutputSink, OutputStore, StoredOutput } from '../operations';
import { tempDir, toolSet } from '../test-helpers';
import { CommandOutput } from './command-output';

const limits = { maxLines: 5, maxBytes: 100 };

function memoryStore(): OutputStore & { readonly bytes: () => number } {
  let total = 0;
  return {
    directory: '/stored',
    bytes: () => total,
    create: (): OutputSink => ({
      write: (chunk) => {
        total += chunk.length;
      },
      close: (): Promise<StoredOutput> =>
        Promise.resolve({ kind: 'saved', path: '/stored/out.log' }),
    }),
  };
}

describe('CommandOutput', () => {
  it('decodes a character split across chunks', async () => {
    const output = new CommandOutput(limits, undefined);
    const euro = Buffer.from('€', 'utf-8');

    output.append(euro.subarray(0, 1));
    output.append(euro.subarray(1, 2));
    output.append(Buffer.concat([euro.subarray(2), Buffer.from('!')]));

    expect(await output.finish()).toEqual({ content: '€!' });
  });

  it('keeps memory bounded for a chatty stream while storing every byte', async () => {
    const store = memoryStore();
    const output = new CommandOutput(limits, store);
    const chunk = Buffer.from('x'.repeat(999) + '\n');

    for (let i = 0; i < 10_000; i++) output.append(chunk);

    const retained = (output as unknown as { tail: string }).tail.length;
    expect(retained).toBeLessThanOrEqual(limits.maxBytes * 4 + chunk.length);
    const rendered = await output.finish();
    expect(store.bytes()).toBe(10_000_000);
    expect(rendered.content).toBe('x'.repeat(100));
    expect(rendered.note).toBe(
      '[Output truncated: showing the last 100 B of line 10000, which is longer than the 100 B limit. Full output: /stored/out.log. Read it with the read tool and offset/limit.]',
    );
  });

  it('does not store output that fits', async () => {
    const store = memoryStore();
    const output = new CommandOutput(limits, store);

    output.append(Buffer.from('a\nb\n'));

    expect(await output.finish()).toEqual({ content: 'a\nb\n' });
    expect(store.bytes()).toBe(0);
  });

  it('stores output that exceeds the line limit only at its end', async () => {
    const store = memoryStore();
    const output = new CommandOutput(limits, store);

    output.append(Buffer.from('1\n2\n3\n4\n5\n6'));
    const rendered = await output.finish();

    expect(store.bytes()).toBe(11);
    expect(rendered.content).toBe('2\n3\n4\n5\n6');
  });

  it('says when the full output is not kept anywhere', async () => {
    const output = new CommandOutput(limits, undefined);

    output.append(Buffer.from('1\n2\n3\n4\n5\n6\n7\n'));

    expect(await output.finish()).toEqual({
      content: '3\n4\n5\n6\n7',
      note: '[Output truncated: showing lines 3-7 of 7.]',
    });
  });

  it('decodes characters a real process writes in separate chunks', async () => {
    const tools = toolSet({
      workingDirectory: await tempDir(),
      shell: { executor: createLocalCommandExecutor() },
    });

    const result = await tools.bash.execute({
      command: "printf '\\342'; sleep 0.1; printf '\\202\\254 ok'",
    });

    expect(result.text).toBe('€ ok');
  });
});
