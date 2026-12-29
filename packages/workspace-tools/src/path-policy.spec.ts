import fs from 'node:fs/promises';
import path from 'node:path';

import { beforeEach, describe, expect, it } from 'vitest';

import type { ToolSet } from './test-helpers';
import { readText, tempDir, toolSet } from './test-helpers';

describe('workspace path policy', () => {
  let root: string;
  let workspace: string;
  let outside: string;
  let skills: string;
  let tools: ToolSet;

  beforeEach(async () => {
    root = await tempDir();
    workspace = path.join(root, 'workspace');
    outside = path.join(root, 'outside');
    skills = path.join(root, 'skills');
    await Promise.all([workspace, outside, skills].map((dir) => fs.mkdir(dir)));
    await fs.writeFile(path.join(outside, 'secret.txt'), 'secret');
    await fs.writeFile(path.join(skills, 'SKILL.md'), 'skill body');
    tools = toolSet({
      workingDirectory: workspace,
      readOnlyDirectories: [skills],
    });
  });

  it('rejects lexical traversal out of the working directory', async () => {
    const result = await tools.read.execute({ path: '../outside/secret.txt' });

    expect(result).toMatchObject({
      isError: true,
      errorCode: 'path_not_allowed',
    });
    expect(result.text).not.toContain('secret\n');
  });

  it('rejects absolute paths outside the allowed directories', async () => {
    const read = await tools.read.execute({
      path: path.join(outside, 'secret.txt'),
    });
    const write = await tools.write.execute({
      path: path.join(outside, 'new.txt'),
      content: 'x',
    });

    expect(read.errorCode).toBe('path_not_allowed');
    expect(write.errorCode).toBe('path_not_allowed');
    await expect(fs.access(path.join(outside, 'new.txt'))).rejects.toThrow();
  });

  it('accepts absolute paths inside the working directory', async () => {
    await fs.writeFile(path.join(workspace, 'a.txt'), 'inside');

    const result = await tools.read.execute({
      path: path.join(workspace, 'a.txt'),
    });

    expect(result).toEqual({ text: 'inside', isError: false });
  });

  it('rejects a symbolic link that escapes, for reading and writing', async () => {
    await fs.symlink(
      path.join(outside, 'secret.txt'),
      path.join(workspace, 'link.txt'),
    );

    const read = await tools.read.execute({ path: 'link.txt' });
    const write = await tools.write.execute({ path: 'link.txt', content: 'x' });
    const edit = await tools.edit.execute({
      path: 'link.txt',
      edits: [{ oldText: 'secret', newText: 'changed' }],
    });

    expect(read.errorCode).toBe('path_not_allowed');
    expect(write.errorCode).toBe('path_not_allowed');
    expect(edit.errorCode).toBe('path_not_allowed');
    expect(await readText(path.join(outside, 'secret.txt'))).toBe('secret');
  });

  it('rejects creating a file beneath a directory link that escapes', async () => {
    await fs.symlink(outside, path.join(workspace, 'out'));

    const result = await tools.write.execute({
      path: 'out/sub/new.txt',
      content: 'x',
    });

    expect(result.errorCode).toBe('path_not_allowed');
    await expect(fs.access(path.join(outside, 'sub'))).rejects.toThrow();
  });

  it('rejects writing through a dangling link whose target lies outside', async () => {
    await fs.symlink(
      path.join(outside, 'created-by-link.txt'),
      path.join(workspace, 'dangling.txt'),
    );

    const result = await tools.write.execute({
      path: 'dangling.txt',
      content: 'x',
    });

    expect(result.errorCode).toBe('path_not_allowed');
    await expect(
      fs.access(path.join(outside, 'created-by-link.txt')),
    ).rejects.toThrow();
  });

  it('follows links that stay inside the working directory', async () => {
    await fs.mkdir(path.join(workspace, 'real'));
    await fs.symlink(
      path.join(workspace, 'real'),
      path.join(workspace, 'alias'),
    );

    const write = await tools.write.execute({
      path: 'alias/file.txt',
      content: 'via link',
    });

    expect(write.isError).toBe(false);
    expect(await readText(path.join(workspace, 'real', 'file.txt'))).toBe(
      'via link',
    );
  });

  it('lets read, and only read, open the read-only directories', async () => {
    const skillFile = path.join(skills, 'SKILL.md');

    const read = await tools.read.execute({ path: skillFile });
    const write = await tools.write.execute({ path: skillFile, content: 'x' });
    const edit = await tools.edit.execute({
      path: skillFile,
      edits: [{ oldText: 'skill', newText: 'changed' }],
    });

    expect(read).toEqual({ text: 'skill body', isError: false });
    expect(write.errorCode).toBe('path_not_allowed');
    expect(edit.errorCode).toBe('path_not_allowed');
    expect(await readText(skillFile)).toBe('skill body');
  });

  it('allows reading a read-only directory through a workspace link, but not writing', async () => {
    await fs.symlink(skills, path.join(workspace, 'skills'));

    const read = await tools.read.execute({ path: 'skills/SKILL.md' });
    const write = await tools.write.execute({
      path: 'skills/SKILL.md',
      content: 'x',
    });

    expect(read.isError).toBe(false);
    expect(write.errorCode).toBe('path_not_allowed');
  });

  it('reports a missing working directory', async () => {
    await fs.rm(workspace, { recursive: true });

    const result = await tools.read.execute({ path: 'a.txt' });

    expect(result).toMatchObject({
      isError: true,
      errorCode: 'workspace_missing',
    });
  });

  it('accepts the canonical form of a working directory given through a link', async () => {
    const alias = path.join(root, 'alias');
    await fs.symlink(workspace, alias);
    await fs.writeFile(path.join(workspace, 'a.txt'), 'content');
    const viaAlias = toolSet({ workingDirectory: alias });

    const relative = await viaAlias.read.execute({ path: 'a.txt' });
    const canonical = await viaAlias.read.execute({
      path: path.join(workspace, 'a.txt'),
    });

    expect(relative.text).toBe('content');
    expect(canonical.text).toBe('content');
  });
});
