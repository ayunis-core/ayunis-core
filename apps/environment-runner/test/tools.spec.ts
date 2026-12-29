import fs from 'node:fs/promises';
import path from 'node:path';

import { afterEach, beforeEach, describe, expect, it } from 'vitest';

import { FakeCore, type FakeSession } from './support/fake-core';
import { connect, shellConfig, tempDir, testConfig } from './support/harness';

let core: FakeCore;

beforeEach(async () => {
  core = await FakeCore.start();
});

afterEach(async () => {
  await core.close();
});

async function connectWith(
  overrides: Partial<Parameters<typeof testConfig>[0]>,
): Promise<{ session: FakeSession; workingDirectory: string }> {
  const workingDirectory = await tempDir();
  await connect(
    core,
    testConfig({
      workingDirectory,
      stateDirectory: await tempDir(),
      apiUrl: core.apiUrl,
      setupToken: core.issueSetupToken(),
      ...overrides,
    }),
  );
  return { session: await core.waitForSession(1), workingDirectory };
}

async function toolNames(session: FakeSession) {
  const { tools } = await session.client.listTools();
  return {
    listed: tools.map((tool) => tool.name),
    manifest: session.manifest.tools.map((tool) => tool.name),
  };
}

function text(result: { content: unknown }): string {
  return (result.content as { text: string }[])
    .map((part) => part.text)
    .join('');
}

describe('built-in tools within the host limits', () => {
  it('leaves out and refuses write, edit and bash with files read-only and the shell off', async () => {
    const { session, workingDirectory } = await connectWith({
      files: 'read-only',
    });

    const write = await session.client.callTool({
      name: 'write',
      arguments: { path: 'notes.md', content: 'x' },
    });
    const bash = await session.client.callTool({
      name: 'bash',
      arguments: { command: 'touch notes.md' },
    });

    expect(await toolNames(session)).toEqual({
      listed: ['read'],
      manifest: ['read'],
    });
    expect(session.manifest.capabilities).toEqual({
      files: 'read-only',
      shell: false,
    });
    expect(write.isError).toBe(true);
    expect(text(write)).toContain('read-only');
    expect(bash.isError).toBe(true);
    expect(text(bash)).toContain('shell off');
    await expect(
      fs.access(path.join(workingDirectory, 'notes.md')),
    ).rejects.toThrow();
  });

  it('offers write and edit with files read-write', async () => {
    const { session, workingDirectory } = await connectWith({
      files: 'read-write',
    });

    const write = await session.client.callTool({
      name: 'write',
      arguments: { path: 'notes.md', content: 'Sitzung' },
    });

    expect((await toolNames(session)).manifest).toEqual([
      'read',
      'write',
      'edit',
    ]);
    expect(write.isError).toBeFalsy();
    expect(
      await fs.readFile(path.join(workingDirectory, 'notes.md'), 'utf8'),
    ).toBe('Sitzung');
  });

  it('refuses a forbidden command before it runs', async () => {
    const { session, workingDirectory } = await connectWith({
      files: 'read-write',
      shell: shellConfig({ forbiddenCommands: [/\brm\b/] }),
    });
    await fs.writeFile(path.join(workingDirectory, 'keep.md'), 'x');

    const result = await session.client.callTool({
      name: 'bash',
      arguments: { command: 'rm keep.md' },
    });

    expect(result.isError).toBe(true);
    expect(text(result)).toContain('forbidden command pattern');
    await expect(
      fs.access(path.join(workingDirectory, 'keep.md')),
    ).resolves.toBeUndefined();
  });

  it('reports progress of a long command and kills it when Core cancels the call', async () => {
    const { session, workingDirectory } = await connectWith({
      shell: shellConfig(),
    });
    const progress: number[] = [];
    const controller = new AbortController();

    const call = session.client.callTool(
      {
        name: 'bash',
        arguments: { command: 'echo $$ > pid; sleep 30; touch finished' },
      },
      {
        signal: controller.signal,
        onprogress: (update) => {
          progress.push(update.progress);
          if (progress.length === 2) controller.abort('stopped by the user');
        },
      },
    );

    await expect(call).rejects.toThrow();
    const pid = Number(
      await fs.readFile(path.join(workingDirectory, 'pid'), 'utf8'),
    );
    await waitUntilGone(pid);
    expect(progress[1]).toBeGreaterThan(progress[0]);
    await expect(
      fs.access(path.join(workingDirectory, 'finished')),
    ).rejects.toThrow();
  });
});

async function waitUntilGone(pid: number): Promise<void> {
  const deadline = Date.now() + 5000;
  for (;;) {
    try {
      process.kill(pid, 0);
    } catch {
      return;
    }
    if (Date.now() > deadline) throw new Error(`Process ${pid} still runs`);
    await new Promise((resolve) => setTimeout(resolve, 50));
  }
}
