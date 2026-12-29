import fs from 'node:fs/promises';
import path from 'node:path';

import {
  createLocalCommandExecutor,
  type WorkspaceTool,
} from '@ayunis/workspace-tools';
import { describe, expect, it } from 'vitest';

import { commandOutputDirectory } from '@/workspace/runner-tools';

import {
  createTestTools,
  shellConfig,
  tempDir,
  testConfig,
} from './support/harness';

async function toolsWithShell() {
  const config = testConfig({
    workingDirectory: await tempDir(),
    stateDirectory: await tempDir(),
    files: 'read-write',
    shell: shellConfig(),
  });
  const tools = await createTestTools(config, createLocalCommandExecutor());
  const call = async (name: string, input: Record<string, unknown>) => {
    const tool = tools.find((candidate) => candidate.name === name);
    if (tool === undefined) throw new Error(`No tool ${name}`);
    return tool.execute(input);
  };
  return { config, call, tools: tools as readonly WorkspaceTool[] };
}

// With the shell on, the file tools run their I/O in the file helper.
describe('file tools through the file helper', () => {
  it('writes, edits and reads files across several chunks and reports missing files as not found', async () => {
    const { call } = await toolsWithShell();
    const lines = Array.from(
      { length: 30_000 },
      (_, index) => `Zeile ${index}`,
    );

    const write = await call('write', {
      path: 'protokoll/sitzung.txt',
      content: lines.join('\n'),
    });
    const edit = await call('edit', {
      path: 'protokoll/sitzung.txt',
      edits: [{ oldText: 'Zeile 29999', newText: 'Ende' }],
    });
    const read = await call('read', {
      path: 'protokoll/sitzung.txt',
      offset: 29_999,
    });
    const missing = await call('read', { path: 'fehlt.txt' });

    expect(write.isError).toBe(false);
    expect(edit.isError).toBe(false);
    expect(read.text).toBe('Zeile 29998\nEnde');
    expect(missing).toMatchObject({ isError: true, errorCode: 'not_found' });
  });

  it('reads the full output of a command from the state directory', async () => {
    const { config, call } = await toolsWithShell();
    const file = path.join(
      commandOutputDirectory(config.stateDirectory),
      'bash-output-1-ab.log',
    );
    await fs.writeFile(file, 'gespeicherte Ausgabe');

    const read = await call('read', { path: file });

    expect(read).toMatchObject({
      isError: false,
      text: 'gespeicherte Ausgabe',
    });
  });
});
