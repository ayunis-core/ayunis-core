import { type ChildProcess, spawn } from 'node:child_process';
import fs from 'node:fs/promises';
import path from 'node:path';

import { afterEach, describe, expect, it } from 'vitest';

import { FakeCore } from './support/fake-core';
import { onCleanup, tempDir } from './support/harness';
import { selfSignedCertificate, startConnectProxy } from './support/network';

const APP_DIRECTORY = path.resolve(import.meta.dirname, '..');

let core: FakeCore | undefined;

afterEach(async () => {
  await core?.close();
  core = undefined;
});

interface RunnerProcess {
  readonly child: ChildProcess;
  readonly output: () => string;
  readonly exited: Promise<number | null>;
}

async function startRunner(
  env: Record<string, string>,
): Promise<RunnerProcess> {
  const workingDirectory = await tempDir();
  const configPath = path.join(await tempDir(), 'config.yaml');
  await fs.writeFile(configPath, `workingDirectory: ${workingDirectory}\n`);
  let output = '';
  const child = spawn(
    process.execPath,
    ['--import', 'tsx', path.join('src', 'main.ts')],
    {
      cwd: APP_DIRECTORY,
      env: {
        PATH: process.env.PATH,
        ENVIRONMENT_RUNNER_CONFIG: configPath,
        ENVIRONMENT_RUNNER_STATE_DIR: await tempDir(),
        ...env,
      },
      stdio: ['ignore', 'pipe', 'pipe'],
    },
  );
  child.stdout.on('data', (chunk: Buffer) => (output += chunk.toString()));
  child.stderr.on('data', (chunk: Buffer) => (output += chunk.toString()));
  const exited = new Promise<number | null>((resolve) =>
    child.once('exit', (code) => resolve(code)),
  );
  onCleanup(async () => {
    child.kill('SIGKILL');
    await exited;
  });
  return { child, output: () => output, exited };
}

describe('runner process', () => {
  it('connects through the proxy in HTTPS_PROXY and stops cleanly on SIGTERM', async () => {
    const { certPath, tls } = await selfSignedCertificate(['localhost']);
    core = await FakeCore.start({ tls });
    const proxy = await startConnectProxy();
    const runner = await startRunner({
      AYUNIS_API_URL: core.apiUrl,
      AYUNIS_SETUP_TOKEN: core.issueSetupToken(),
      HTTPS_PROXY: proxy.url,
      NODE_EXTRA_CA_CERTS: certPath,
    });

    const session = await core.waitForSession(1);
    runner.child.kill('SIGTERM');

    expect(proxy.tunnels).toContain(`localhost:${core.port}`);
    expect(session.manifest.capabilities).toEqual({
      files: 'read-only',
      shell: false,
    });
    expect(await runner.exited).toBe(0);
    expect(runner.output()).toContain(`Using the proxy ${proxy.url}/.`);
  }, 30_000);

  it('exits with an explanation when the credential is revoked', async () => {
    core = await FakeCore.start();
    const runner = await startRunner({
      AYUNIS_API_URL: core.apiUrl,
      AYUNIS_SETUP_TOKEN: core.issueSetupToken(),
    });
    await core.waitForSession(1);

    await core.revokeCredential();

    expect(await runner.exited).toBe(1);
    expect(runner.output()).toMatch(
      /ERROR Ayunis rejected the runner's credential/,
    );
  }, 30_000);
});
