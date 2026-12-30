import fs from 'node:fs/promises';
import path from 'node:path';

import { beforeEach, describe, expect, it } from 'vitest';

import { createWorkspaceTools } from './create-workspace-tools';
import { createLocalCommandExecutor } from './local/local-command-executor';
import { createLocalFileSystem } from './local/local-file-system';
import { tempDir, toolSet } from './test-helpers';

describe('createWorkspaceTools', () => {
  let workspace: string;

  beforeEach(async () => {
    workspace = await tempDir();
  });

  const names = (options: { readOnly?: boolean; shell?: boolean }) =>
    createWorkspaceTools({
      workingDirectory: workspace,
      fileSystem: createLocalFileSystem(),
      readOnly: options.readOnly,
      shell: options.shell
        ? { executor: createLocalCommandExecutor() }
        : undefined,
    }).map((tool) => tool.name);

  it.each([
    [{ shell: true }, ['read', 'write', 'edit', 'bash']],
    [{ shell: false }, ['read', 'write', 'edit']],
    [{ readOnly: true, shell: true }, ['read', 'bash']],
    [{ readOnly: true, shell: false }, ['read']],
  ])('returns exactly the configured tools for %o', (options, expected) => {
    expect(names(options)).toEqual(expected);
  });

  it('declares closed JSON schemas with required properties', () => {
    const tools = createWorkspaceTools({
      workingDirectory: workspace,
      fileSystem: createLocalFileSystem(),
      shell: { executor: createLocalCommandExecutor() },
    });

    expect(tools.map((tool) => [tool.name, tool.inputSchema.required])).toEqual(
      [
        ['read', ['path']],
        ['write', ['path', 'content']],
        ['edit', ['path', 'edits']],
        ['bash', ['command']],
      ],
    );
    for (const tool of tools) {
      expect(tool.inputSchema).toMatchObject({
        type: 'object',
        additionalProperties: false,
      });
    }
  });

  it('names the read-only directories and the host timeout in the descriptions', () => {
    const tools = createWorkspaceTools({
      workingDirectory: workspace,
      fileSystem: createLocalFileSystem(),
      readOnlyDirectories: ['/plugins/skills'],
      shell: {
        executor: createLocalCommandExecutor(),
        maxTimeoutSeconds: 120,
      },
    });
    const [read, , , bash] = tools;

    expect(read.description).toContain('/plugins/skills');
    expect(bash.description).toContain('at most 120 seconds');
  });

  it('rejects a relative working directory and limits without room for notes', () => {
    const fileSystem = createLocalFileSystem();

    expect(() =>
      createWorkspaceTools({ workingDirectory: 'relative', fileSystem }),
    ).toThrow('workingDirectory must be an absolute path');
    expect(() =>
      createWorkspaceTools({
        workingDirectory: workspace,
        fileSystem,
        outputLimits: { maxLines: 10, maxBytes: 199_000 },
      }),
    ).toThrow('must leave 4000 characters');
  });

  it('rejects input that is not an object', async () => {
    const { read } = toolSet({ workingDirectory: workspace });

    expect(await read.execute('a.txt')).toEqual({
      text: 'Invalid input for read: the input must be an object.',
      isError: true,
      errorCode: 'invalid_input',
    });
  });

  it('turns unexpected operation failures into error results', async () => {
    const local = createLocalFileSystem();
    const { read } = toolSet({
      workingDirectory: workspace,
      fileSystem: {
        ...local,
        stat: () =>
          Promise.reject(
            Object.assign(new Error('EACCES: permission denied'), {
              code: 'EACCES',
            }),
          ),
      },
    });
    await fs.writeFile(path.join(workspace, 'a.txt'), 'x');

    expect(await read.execute({ path: 'a.txt' })).toEqual({
      text: 'The operation failed: EACCES: permission denied',
      isError: true,
      errorCode: 'io_error',
    });
  });

  it('keeps every result within the maximum result length', async () => {
    const { read } = toolSet({
      workingDirectory: workspace,
      outputLimits: { maxLines: 10, maxBytes: 100 },
      maxResultLength: 4_100,
    });
    const longName = `${'n'.repeat(5_000)}.txt`;

    const result = await read.execute({ path: longName });

    expect(result.text.length).toBeLessThanOrEqual(4_100);
    expect(result.text).toMatch(
      /\[Result truncated to fit the tool result limit\.\]$/,
    );
  });

  it('does not start an operation when already aborted', async () => {
    const { write } = toolSet({ workingDirectory: workspace });
    const controller = new AbortController();
    controller.abort();

    const result = await write.execute(
      { path: 'a.txt', content: 'x' },
      { signal: controller.signal },
    );

    expect(result.errorCode).toBe('aborted');
    await expect(fs.access(path.join(workspace, 'a.txt'))).rejects.toThrow();
  });
});
