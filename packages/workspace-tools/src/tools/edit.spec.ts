import fs from 'node:fs/promises';
import path from 'node:path';

import { beforeEach, describe, expect, it } from 'vitest';

import type { ToolSet } from '../test-helpers';
import { tempDir, toolSet } from '../test-helpers';

describe('edit', () => {
  let workspace: string;
  let tools: ToolSet;
  let file: string;

  beforeEach(async () => {
    workspace = await tempDir();
    tools = toolSet({ workingDirectory: workspace });
    file = path.join(workspace, 'f.txt');
  });

  const edit = (...edits: Array<[string, string]>) =>
    tools.edit.execute({
      path: 'f.txt',
      edits: edits.map(([oldText, newText]) => ({ oldText, newText })),
    });
  const bytes = () => fs.readFile(file);

  it('applies several replacements against the original and shows a diff', async () => {
    await fs.writeFile(file, 'alpha\nbeta\ngamma\n');

    const result = await edit(['alpha', 'ALPHA'], ['gamma', 'beta']);

    expect(result.isError).toBe(false);
    expect(result.text).toBe(
      [
        'Edited f.txt: replaced 2 blocks.',
        '',
        '--- f.txt',
        '+++ f.txt',
        '@@ -1,3 +1,3 @@',
        '-alpha',
        '+ALPHA',
        ' beta',
        '-gamma',
        '+beta',
      ].join('\n'),
    );
    expect((await bytes()).toString()).toBe('ALPHA\nbeta\nbeta\n');
  });

  it('reports a missing file', async () => {
    const result = await edit(['a', 'b']);

    expect(result.errorCode).toBe('not_found');
  });

  it('rejects text that is not found, and changes nothing', async () => {
    await fs.writeFile(file, 'one two');

    const result = await edit(['one', '1'], ['three', '3']);

    expect(result).toMatchObject({ isError: true, errorCode: 'edit_no_match' });
    expect(result.text).toContain('edits[1].oldText was not found');
    expect((await bytes()).toString()).toBe('one two');
  });

  it('does not match approximately', async () => {
    await fs.writeFile(file, 'say “hi”  \n');

    const result = await edit(['say "hi"', 'x']);

    expect(result.errorCode).toBe('edit_no_match');
  });

  it('rejects text that occurs more than once', async () => {
    await fs.writeFile(file, 'x = 1\nx = 1\n');

    const result = await edit(['x = 1', 'x = 2']);

    expect(result.errorCode).toBe('edit_ambiguous');
    expect((await bytes()).toString()).toBe('x = 1\nx = 1\n');
  });

  it('treats overlapping occurrences of the same text as ambiguous', async () => {
    await fs.writeFile(file, 'aaa');

    expect((await edit(['aa', 'b'])).errorCode).toBe('edit_ambiguous');
  });

  it.each([
    ['overlapping', ['one two', 'two three']],
    ['nested', ['one two three', 'two']],
    ['duplicate', ['two', 'two']],
  ])('rejects %s replacements', async (_, [first, second]) => {
    await fs.writeFile(file, 'one two three');

    const result = await edit([first, 'X'], [second, 'Y']);

    expect(result).toMatchObject({ errorCode: 'edit_overlap' });
    expect(result.text).toContain('edits[0] and edits[1] overlap');
    expect((await bytes()).toString()).toBe('one two three');
  });

  it('accepts adjacent replacements', async () => {
    await fs.writeFile(file, 'onetwo');

    await edit(['one', '1'], ['two', '2']);

    expect((await bytes()).toString()).toBe('12');
  });

  it('rejects an empty oldText', async () => {
    await fs.writeFile(file, 'abc');

    const result = await edit(['', 'x']);

    expect(result.errorCode).toBe('invalid_input');
    expect(result.text).toContain('oldText must not be empty');
  });

  it('rejects an empty edit list', async () => {
    await fs.writeFile(file, 'abc');

    const result = await tools.edit.execute({ path: 'f.txt', edits: [] });

    expect(result.errorCode).toBe('invalid_input');
  });

  it('rejects edits that change nothing', async () => {
    await fs.writeFile(file, 'abc');

    expect((await edit(['b', 'b'])).errorCode).toBe('edit_no_change');
  });

  it('preserves CRLF line endings, also for inserted lines', async () => {
    await fs.writeFile(file, 'one\r\ntwo\r\nthree\r\n');

    await edit(['one\ntwo', 'one\ninserted\ntwo']);

    expect((await bytes()).toString()).toBe(
      'one\r\ninserted\r\ntwo\r\nthree\r\n',
    );
  });

  it('matches oldText sent with CRLF against an LF file', async () => {
    await fs.writeFile(file, 'one\ntwo\n');

    await edit(['one\r\ntwo', 'one\r\n2']);

    expect((await bytes()).toString()).toBe('one\n2\n');
  });

  it('keeps the bytes of untouched lines in a file with mixed endings', async () => {
    await fs.writeFile(file, 'a\r\nb\nc\r\nd\n');

    await edit(['c', 'C']);

    expect((await bytes()).toString()).toBe('a\r\nb\nC\r\nd\n');
  });

  it('preserves a UTF-8 BOM', async () => {
    await fs.writeFile(file, '\uFEFFtitle: alt\r\n');

    await edit(['alt', 'neu']);

    expect(await bytes()).toEqual(Buffer.from('\uFEFFtitle: neu\r\n', 'utf-8'));
  });

  it('refuses files that are not valid UTF-8', async () => {
    const latin1 = Buffer.from([0x47, 0x72, 0xfc, 0xdf, 0x65]);
    await fs.writeFile(file, latin1);

    const result = await edit(['G', 'g']);

    expect(result.errorCode).toBe('invalid_utf8');
    expect(await bytes()).toEqual(latin1);
  });

  it('bounds the diff of a large change', async () => {
    const original = Array.from({ length: 500 }, (_, i) => `l${i}`).join('\n');
    await fs.writeFile(file, original);

    const result = await edit([original, original.toUpperCase()]);

    expect(result.isError).toBe(false);
    expect(result.text).toMatch(/\[Diff truncated: \d+ more lines\.\]$/);
    expect(result.text.split('\n').length).toBeLessThan(210);
  });
});
