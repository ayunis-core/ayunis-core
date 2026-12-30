import fs from 'node:fs/promises';
import path from 'node:path';

import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import type { WorkspaceToolProgress } from '../contracts';
import type { ShellOptions } from '../create-workspace-tools';
import { createLocalCommandExecutor } from '../local/local-command-executor';
import { createLocalOutputStore } from '../local/local-output-store';
import type { CommandExecutor } from '../operations';
import { readText, tempDir, toolSet } from '../test-helpers';

const isAlive = (pid: number) => {
  try {
    process.kill(pid, 0);
    return true;
  } catch {
    return false;
  }
};

async function waitUntil(condition: () => Promise<boolean>, ms = 2000) {
  const deadline = Date.now() + ms;
  while (Date.now() < deadline) {
    if (await condition()) return;
    await new Promise((resolve) => setTimeout(resolve, 20));
  }
  throw new Error('condition not met in time');
}

describe('bash with the local executor', () => {
  let workspace: string;
  let storeDir: string;

  beforeEach(async () => {
    workspace = await tempDir();
    storeDir = path.join(await tempDir(), 'output');
  });

  afterEach(() => {
    delete process.env.WORKSPACE_TOOLS_TEST_SECRET;
    delete process.env.WORKSPACE_TOOLS_TEST_ALLOWED;
  });

  const bash = (shell: Partial<ShellOptions> = {}) =>
    toolSet({
      workingDirectory: workspace,
      outputLimits: { maxLines: 20, maxBytes: 1024 },
      maxResultLength: 5_024,
      shell: { executor: createLocalCommandExecutor(), ...shell },
    }).bash;

  it('runs in the working directory and combines stdout and stderr in arrival order', async () => {
    const result = await bash().execute({
      command: 'pwd; sleep 0.05; echo err >&2; sleep 0.05; echo out',
    });

    expect(result).toEqual({
      text: `${workspace}\nerr\nout\n`,
      isError: false,
    });
  });

  it('says when a command printed nothing', async () => {
    expect((await bash().execute({ command: 'true' })).text).toBe(
      '(no output)',
    );
  });

  it('reports a non-zero exit code as an error with the output', async () => {
    const result = await bash().execute({ command: 'echo failing; exit 3' });

    expect(result).toEqual({
      text: 'failing\n\n\n[Command exited with code 3.]',
      isError: true,
      errorCode: 'exit_nonzero',
    });
  });

  it('times out and stops the complete process tree', async () => {
    const pidFile = path.join(workspace, 'pid');
    const started = Date.now();

    const result = await bash().execute({
      command: `sleep 30 & echo $! > ${pidFile}; echo started; wait`,
      timeout: 0.5,
    });

    expect(Date.now() - started).toBeLessThan(5000);
    expect(result.errorCode).toBe('timeout');
    expect(result.text).toBe(
      'started\n\n\n[Command timed out after 0.5 seconds; it and the processes it started were stopped.]',
    );
    const pid = Number(await readText(pidFile));
    await waitUntil(async () => !isAlive(pid));
  });

  it('applies the host timeout when the model sets none or a longer one', async () => {
    const tool = bash({ maxTimeoutSeconds: 0.3 });

    const omitted = await tool.execute({ command: 'sleep 10' });
    const longer = await tool.execute({ command: 'sleep 10', timeout: 60 });

    expect(omitted.errorCode).toBe('timeout');
    expect(longer.text).toContain('timed out after 0.3 seconds');
  });

  it('stops the process tree on cancellation', async () => {
    const pidFile = path.join(workspace, 'pid');
    const controller = new AbortController();

    const pending = bash().execute(
      { command: `sleep 30 & echo $! > ${pidFile}; wait` },
      { signal: controller.signal },
    );
    await waitUntil(() =>
      fs.access(pidFile).then(
        () => true,
        () => false,
      ),
    );
    controller.abort();
    const result = await pending;

    expect(result.errorCode).toBe('aborted');
    const pid = Number(await readText(pidFile));
    await waitUntil(async () => !isAlive(pid));
  });

  it('reports a shell that cannot be started', async () => {
    const result = await bash({
      executor: createLocalCommandExecutor({ shell: '/nonexistent/bash' }),
    }).execute({ command: 'echo hi' });

    expect(result.errorCode).toBe('spawn_failed');
    expect(result.text).toContain('The command could not be run:');
  });

  it('reports a missing working directory', async () => {
    await fs.rm(workspace, { recursive: true });

    const result = await bash().execute({ command: 'echo hi' });

    expect(result.errorCode).toBe('workspace_missing');
  });

  it('keeps output that arrives after the shell has exited', async () => {
    const result = await bash().execute({
      command: 'printf early; (sleep 0.1; printf late) &',
    });

    expect(result.text).toBe('earlylate');
  });

  it('keeps the tail of high-volume output and stores all of it', async () => {
    const tool = bash({
      outputStore: createLocalOutputStore({ directory: storeDir }),
    });

    const result = await tool.execute({ command: 'seq 1 200000' });

    expect(result.isError).toBe(false);
    const [content, note] = result.text.split('\n\n');
    expect(content.split('\n')).toEqual(
      Array.from({ length: 20 }, (_, i) => String(199_981 + i)),
    );
    expect(note).toMatch(
      /^\[Output truncated: showing lines 199981-200000 of 200000\. Full output: .+\. Read it with the read tool and offset\/limit\.\]$/,
    );
    const stored = /Full output: (.+?\.log)\./.exec(note)?.[1] ?? '';
    expect(path.dirname(stored)).toBe(storeDir);
    const full = await readText(stored);
    expect(full.split('\n')).toHaveLength(200_001);
  });

  it('lets the read tool open stored output', async () => {
    const tools = toolSet({
      workingDirectory: workspace,
      outputLimits: { maxLines: 20, maxBytes: 1024 },
      maxResultLength: 5_024,
      shell: {
        executor: createLocalCommandExecutor(),
        outputStore: createLocalOutputStore({ directory: storeDir }),
      },
    });
    const result = await tools.bash.execute({ command: 'seq 1 100' });
    const stored = /Full output: (.+?\.log)\./.exec(result.text)?.[1] ?? '';

    const read = await tools.read.execute({ path: stored, limit: 2 });

    expect(read.text).toBe(
      '1\n2\n\n[98 more lines in the file. Use offset=3 to continue.]',
    );
  });

  it('never passes on variables of this process that are not allowlisted', async () => {
    process.env.WORKSPACE_TOOLS_TEST_SECRET = 'leaked';
    process.env.WORKSPACE_TOOLS_TEST_ALLOWED = 'allowed';
    const tool = bash({
      executor: createLocalCommandExecutor({
        environment: {
          inherit: ['WORKSPACE_TOOLS_TEST_ALLOWED'],
          set: { GREETING: 'hello' },
        },
      }),
    });

    const result = await tool.execute({
      command:
        'echo "${WORKSPACE_TOOLS_TEST_SECRET:-unset} $WORKSPACE_TOOLS_TEST_ALLOWED $GREETING"; env | grep -c WORKSPACE_TOOLS_TEST_SECRET',
    });

    expect(result.text).toBe(
      'unset allowed hello\n0\n\n\n[Command exited with code 1.]',
    );
  });

  it('refuses a forbidden command before running it', async () => {
    const run = vi.fn<CommandExecutor['run']>();
    const tool = bash({
      executor: { run },
      forbiddenCommands: [/\brm\s+-rf\b/g],
    });

    const first = await tool.execute({ command: 'rm -rf build' });
    const second = await tool.execute({ command: 'cd x && rm -rf y' });

    expect(first).toEqual({
      text: "Command refused before running: it matches the forbidden command pattern /\\brm\\s+-rf\\b/ set by the environment's host. Do not try to work around this restriction.",
      isError: true,
      errorCode: 'command_refused',
    });
    expect(second.errorCode).toBe('command_refused');
    expect(run).not.toHaveBeenCalled();
  });

  it('refuses a command that matches no allowed pattern', async () => {
    const tool = bash({ allowedCommands: [/^echo\b/, /^ls\b/] });

    const refused = await tool.execute({ command: 'touch created' });
    const allowed = await tool.execute({ command: 'echo ok' });

    expect(refused.errorCode).toBe('command_refused');
    await expect(fs.access(path.join(workspace, 'created'))).rejects.toThrow();
    expect(allowed.text).toBe('ok\n');
  });

  it('reports progress while a quiet command runs', async () => {
    const updates: WorkspaceToolProgress[] = [];

    await bash().execute(
      { command: 'sleep 1.3' },
      { onProgress: (progress) => updates.push(progress) },
    );

    expect(updates.length).toBeGreaterThanOrEqual(1);
    expect(updates[0]).toMatchObject({ outputBytes: 0 });
    expect(updates[0].elapsedMs).toBeGreaterThanOrEqual(900);
  });
});
