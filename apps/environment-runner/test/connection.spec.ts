import fs from 'node:fs/promises';
import path from 'node:path';

import { afterEach, beforeEach, describe, expect, it } from 'vitest';

import { CredentialStore } from '@/connection/credential-store';
import { FatalError } from '@/fatal-error';

import { FakeCore } from './support/fake-core';
import { connect, tempDir, testConfig } from './support/harness';

let core: FakeCore;

beforeEach(async () => {
  core = await FakeCore.start();
});

afterEach(async () => {
  await core.close();
});

async function directories() {
  return { workingDirectory: await tempDir(), stateDirectory: await tempDir() };
}

async function readText(
  session: Awaited<ReturnType<FakeCore['waitForSession']>>,
) {
  const result = await session.client.callTool({
    name: 'read',
    arguments: { path: 'AGENTS.md' },
  });
  return result.content;
}

describe('connection to Core', () => {
  it('registers once and reuses the stored credential after a restart, without a new setup token', async () => {
    const dirs = await directories();
    await fs.writeFile(
      path.join(dirs.workingDirectory, 'AGENTS.md'),
      'Ratsprotokolle',
    );
    const setupToken = core.issueSetupToken();
    const config = testConfig({ ...dirs, setupToken, apiUrl: core.apiUrl });

    const first = await connect(core, config);
    const firstSession = await core.waitForSession(1);
    await first.stop();
    const second = await connect(core, config);
    const secondSession = await core.waitForSession(2);

    expect(core.registrations).toBe(1);
    expect(firstSession.manifest.instructions).toBe('Ratsprotokolle');
    expect(await readText(secondSession)).toEqual([
      { type: 'text', text: 'Ratsprotokolle' },
    ]);
    const credentialFile = path.join(dirs.stateDirectory, 'credential.json');
    expect((await fs.stat(credentialFile)).mode & 0o777).toBe(0o600);
    await second.stop();
  });

  it('registers again when the host configures a new setup token', async () => {
    const dirs = await directories();
    const base = testConfig({ ...dirs, apiUrl: core.apiUrl });

    const first = await connect(core, {
      ...base,
      setupToken: core.issueSetupToken(),
    });
    await core.waitForSession(1);
    await first.stop();
    await connect(core, { ...base, setupToken: core.issueSetupToken() });
    await core.waitForSession(2);

    expect(core.registrations).toBe(2);
  });

  it('stops with an actionable message when the credential is revoked', async () => {
    const dirs = await directories();
    const runner = await connect(
      core,
      testConfig({
        ...dirs,
        apiUrl: core.apiUrl,
        setupToken: core.issueSetupToken(),
      }),
    );
    await core.waitForSession(1);

    await core.revokeCredential();

    await expect(runner.done).rejects.toThrow(FatalError);
    await expect(runner.done).rejects.toThrow(
      /rejected the runner's credential.*generate a new setup token/s,
    );
  });

  it('stores the credential when told to stop while Ayunis exchanges the setup token', async () => {
    const dirs = await directories();
    let release = () => {};
    core.registrationHold = new Promise((resolve) => (release = resolve));
    const runner = await connect(
      core,
      testConfig({
        ...dirs,
        apiUrl: core.apiUrl,
        setupToken: core.issueSetupToken(),
      }),
    );
    await waitUntil(() => core.registrations === 1);

    const stopped = runner.stop();
    release();
    await stopped;

    expect(await new CredentialStore(dirs.stateDirectory).load()).toMatchObject(
      { environmentId: core.environmentId },
    );
  });

  it('stops when the setup token is used up', async () => {
    const dirs = await directories();
    const runner = await connect(
      core,
      testConfig({ ...dirs, apiUrl: core.apiUrl, setupToken: 'already-used' }),
    );

    await expect(runner.done).rejects.toThrow(/rejected the setup token/);
  });

  it('stops with Core’s explanation when the protocol version is rejected', async () => {
    const dirs = await directories();
    core.protocolRejection = 'Update the environment runner.';
    const runner = await connect(
      core,
      testConfig({
        ...dirs,
        apiUrl: core.apiUrl,
        setupToken: core.issueSetupToken(),
      }),
    );

    await expect(runner.done).rejects.toThrow('Update the environment runner.');
    expect(core.registrations).toBe(0);
  });

  it('opens a new session when Core ends the session', async () => {
    const dirs = await directories();
    await fs.writeFile(path.join(dirs.workingDirectory, 'AGENTS.md'), 'x');
    await connect(
      core,
      testConfig({
        ...dirs,
        apiUrl: core.apiUrl,
        setupToken: core.issueSetupToken(),
      }),
    );
    await core.waitForSession(1);

    await core.endSession();
    const next = await core.waitForSession(2);

    expect(await readText(next)).toEqual([{ type: 'text', text: 'x' }]);
    expect(core.registrations).toBe(1);
  });

  it('keeps retrying while Core is unreachable or the feature is off', async () => {
    const dirs = await directories();
    core.outage = 404;
    const runner = await connect(
      core,
      testConfig({
        ...dirs,
        apiUrl: core.apiUrl,
        setupToken: core.issueSetupToken(),
      }),
    );
    await waitUntil(() => core.requests.length >= 3);

    core.outage = undefined;
    await core.waitForSession(1);

    expect(runner.logs.join('')).toContain(
      "Can't register with Ayunis (Ayunis answered with HTTP 404); retrying",
    );
  });

  it('refuses to start without a stored credential or setup token', async () => {
    const runner = await connect(
      core,
      testConfig({ ...(await directories()), apiUrl: core.apiUrl }),
    );

    await expect(runner.done).rejects.toThrow(/AYUNIS_SETUP_TOKEN is not set/);
  });
});

async function waitUntil(condition: () => boolean): Promise<void> {
  const deadline = Date.now() + 5000;
  while (!condition()) {
    if (Date.now() > deadline) throw new Error('Timed out waiting');
    await new Promise((resolve) => setTimeout(resolve, 10));
  }
}
