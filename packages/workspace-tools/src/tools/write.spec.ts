import fs from 'node:fs/promises';
import path from 'node:path';

import { beforeEach, describe, expect, it } from 'vitest';

import type { ToolSet } from '../test-helpers';
import { readText, tempDir, toolSet } from '../test-helpers';

describe('write', () => {
  let workspace: string;
  let tools: ToolSet;

  beforeEach(async () => {
    workspace = await tempDir();
    tools = toolSet({ workingDirectory: workspace });
  });

  it('creates a file and its parent directories', async () => {
    const result = await tools.write.execute({
      path: 'a/b/c.txt',
      content: 'hello',
    });

    expect(result).toEqual({
      text: 'Created a/b/c.txt (5 bytes).',
      isError: false,
    });
    expect(await readText(path.join(workspace, 'a/b/c.txt'))).toBe('hello');
  });

  it('overwrites a file completely and reports UTF-8 bytes', async () => {
    await fs.writeFile(path.join(workspace, 'f.txt'), 'a much longer old text');

    const result = await tools.write.execute({ path: 'f.txt', content: 'äö€' });

    expect(result.text).toBe('Overwrote f.txt (7 bytes).');
    expect(await readText(path.join(workspace, 'f.txt'))).toBe('äö€');
  });

  it('writes an empty file', async () => {
    const result = await tools.write.execute({ path: 'e.txt', content: '' });

    expect(result.isError).toBe(false);
    expect(await readText(path.join(workspace, 'e.txt'))).toBe('');
  });

  it('refuses to replace a directory', async () => {
    await fs.mkdir(path.join(workspace, 'dir'));

    const result = await tools.write.execute({ path: 'dir', content: 'x' });

    expect(result.errorCode).toBe('not_a_file');
  });

  it('rejects input without content', async () => {
    const result = await tools.write.execute({ path: 'x.txt' });

    expect(result).toMatchObject({ errorCode: 'invalid_input' });
    expect(result.text).toContain('content must be a string');
  });
});
