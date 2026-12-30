import fs from 'node:fs/promises';
import path from 'node:path';

import { beforeEach, describe, expect, it } from 'vitest';

import type { ToolSet } from '../test-helpers';
import { tempDir, toolSet } from '../test-helpers';

const lines = (count: number, from = 1) =>
  Array.from({ length: count }, (_, i) => `line ${i + from}`);

describe('read', () => {
  let workspace: string;
  let tools: ToolSet;

  beforeEach(async () => {
    workspace = await tempDir();
    tools = toolSet({
      workingDirectory: workspace,
      outputLimits: { maxLines: 5, maxBytes: 64 },
      maxResultLength: 4_064,
    });
  });

  const write = (name: string, content: string | Buffer) =>
    fs.writeFile(path.join(workspace, name), content);

  it('reports a missing file', async () => {
    const result = await tools.read.execute({ path: 'missing.txt' });

    expect(result).toEqual({
      text: 'File not found: missing.txt',
      isError: true,
      errorCode: 'not_found',
    });
  });

  it('refuses a directory', async () => {
    await fs.mkdir(path.join(workspace, 'dir'));

    const result = await tools.read.execute({ path: 'dir' });

    expect(result.errorCode).toBe('not_a_file');
  });

  it('returns a short file unchanged', async () => {
    await write('a.txt', 'one\ntwo\n');

    expect(await tools.read.execute({ path: 'a.txt' })).toEqual({
      text: 'one\ntwo',
      isError: false,
    });
  });

  it('says when a file is empty', async () => {
    await write('empty.txt', '');

    expect((await tools.read.execute({ path: 'empty.txt' })).text).toBe(
      '(empty.txt is empty)',
    );
  });

  it('keeps the head and names the next offset when the line limit is hit', async () => {
    await write('long.txt', lines(12).join('\n'));

    const result = await tools.read.execute({ path: 'long.txt' });

    expect(result.text).toBe(
      `${lines(5).join('\n')}\n\n[Showing lines 1-5 of 12. Use offset=6 to continue.]`,
    );
  });

  it('continues from an offset', async () => {
    await write('long.txt', lines(12).join('\n'));

    const result = await tools.read.execute({ path: 'long.txt', offset: 11 });

    expect(result.text).toBe('line 11\nline 12');
  });

  it('honors a limit and says how much is left', async () => {
    await write('long.txt', lines(12).join('\n'));

    const result = await tools.read.execute({
      path: 'long.txt',
      offset: 3,
      limit: 2,
    });

    expect(result.text).toBe(
      'line 3\nline 4\n\n[8 more lines in the file. Use offset=5 to continue.]',
    );
  });

  it('keeps complete lines when the byte limit is hit', async () => {
    await write('wide.txt', ['a'.repeat(31), 'b'.repeat(31), 'c'].join('\n'));

    const result = await tools.read.execute({ path: 'wide.txt' });

    expect(result.text).toBe(
      `${'a'.repeat(31)}\n${'b'.repeat(31)}\n\n[Showing lines 1-2 of 3. Use offset=3 to continue.]`,
    );
  });

  it('does not count the CR of a CRLF line against the byte limit', async () => {
    await write('crlf.txt', `${'x'.repeat(64)}\r\nnext\r\n`);

    const result = await tools.read.execute({ path: 'crlf.txt' });

    expect(result.text).toBe(
      `${'x'.repeat(64)}\n\n[Showing lines 1-1 of 2. Use offset=2 to continue.]`,
    );
  });

  it('shows the beginning of a line longer than the byte limit', async () => {
    await write('wide.txt', `${'x'.repeat(100)}\nnext`);

    const result = await tools.read.execute({ path: 'wide.txt' });

    expect(result.text).toBe(
      `${'x'.repeat(64)}\n\n[Line 1 is 100 B, more than the 64 B output limit; only its beginning is shown. Use offset=2 to continue with the next line.]`,
    );
  });

  it('rejects an offset beyond the end of the file', async () => {
    await write('a.txt', 'one\ntwo\n');

    const result = await tools.read.execute({ path: 'a.txt', offset: 3 });

    expect(result).toEqual({
      text: 'Offset 3 is beyond the end of a.txt (2 lines total).',
      isError: true,
      errorCode: 'offset_out_of_range',
    });
  });

  it.each([
    [{ offset: 0 }, 'offset must be a positive integer'],
    [{ offset: 1.5 }, 'offset must be a positive integer'],
    [{ limit: -1 }, 'limit must be a positive integer'],
    [{ extra: true }, 'unknown properties: extra'],
  ])('rejects invalid input %o', async (extra, message) => {
    await write('a.txt', 'one');

    const result = await tools.read.execute({ path: 'a.txt', ...extra });

    expect(result.errorCode).toBe('invalid_input');
    expect(result.text).toContain(message);
  });

  it('strips the BOM and CR line endings from the output', async () => {
    await write('crlf.txt', '\uFEFFone\r\ntwo\r\n');

    expect((await tools.read.execute({ path: 'crlf.txt' })).text).toBe(
      'one\ntwo',
    );
  });

  it('decodes multi-byte characters split across read chunks', async () => {
    const wide = toolSet({
      workingDirectory: workspace,
      outputLimits: { maxLines: 10, maxBytes: 100_000 },
    });
    // 65535 ASCII bytes put the 3-byte "€" across the 64 KiB chunk boundary.
    await write('utf8.txt', `${'a'.repeat(65_535)}€ü\nzweite Zeile`);

    const result = await wide.read.execute({ path: 'utf8.txt', offset: 1 });

    expect(result.text).toBe(`${'a'.repeat(65_535)}€ü\nzweite Zeile`);
    expect(result.text).not.toContain('�');
  });

  it('does not cut a multi-byte character at the byte limit', async () => {
    await write('umlaut.txt', 'ä'.repeat(40));

    const result = await tools.read.execute({ path: 'umlaut.txt' });

    expect(result.text.startsWith('ä'.repeat(32) + '\n')).toBe(true);
    expect(result.text).not.toContain('�');
  });

  it('refuses binary files', async () => {
    await write('image.png', Buffer.from([0x89, 0x50, 0x4e, 0x47, 0, 1, 2]));

    const result = await tools.read.execute({ path: 'image.png' });

    expect(result.errorCode).toBe('binary_file');
  });

  it('counts lines of a large file without returning them', async () => {
    await write('big.txt', lines(100_000).join('\n'));

    const result = await tools.read.execute({
      path: 'big.txt',
      offset: 99_999,
    });

    expect(result.text).toBe('line 99999\nline 100000');
  });
});
