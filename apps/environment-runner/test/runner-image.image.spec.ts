import { readFile } from 'node:fs/promises';

import { afterEach, beforeAll, describe, expect, it } from 'vitest';

import { FakeCore, type FakeSession } from './support/fake-core';
import { selfSignedCertificate, startConnectProxy } from './support/network';
import { docker, exitCode, logs, startContainer } from './support/docker';

const image = process.env.ENVIRONMENT_RUNNER_IMAGE;
if (image === undefined || image === '') {
  throw new Error('Set ENVIRONMENT_RUNNER_IMAGE to the image to test.');
}
const IMAGE = image;

const DOCKER_HOST = 'host.docker.internal';
const CA_PATH = '/etc/environment-runner/ca.pem';
const CONFIG_PATH = '/etc/environment-runner/config.yaml';

let core: FakeCore | undefined;

afterEach(async () => {
  await core?.close();
  core = undefined;
});

beforeAll(async () => {
  await docker('image', 'inspect', IMAGE);
});

function text(result: { content: unknown }): string {
  return (result.content as { text: string }[])
    .map((part) => part.text)
    .join('');
}

async function bash(session: FakeSession, command: string) {
  const result = await session.client.callTool({
    name: 'bash',
    arguments: { command },
  });
  return { isError: result.isError === true, text: text(result) };
}

async function startRunner(
  config: string,
  options: { dockerArgs?: string[]; env?: Record<string, string> } = {},
) {
  core = await FakeCore.start({ host: '0.0.0.0', urlHost: DOCKER_HOST });
  const name = await startContainer(IMAGE, {
    env: {
      AYUNIS_API_URL: core.apiUrl,
      AYUNIS_SETUP_TOKEN: core.issueSetupToken(),
      ...options.env,
    },
    files: { [CONFIG_PATH]: config },
    dockerArgs: options.dockerArgs,
  });
  return { core, name };
}

const READ_WRITE_SHELL = `files: read-write
shell:
  enabled: true
  forbiddenCommands: ['\\brm\\b']
`;

describe('environment runner image', () => {
  it('connects through an HTTPS proxy with an extra CA, survives a restart without a new setup token and exits once revoked', async () => {
    const { certPath, tls } = await selfSignedCertificate([DOCKER_HOST]);
    core = await FakeCore.start({ tls, host: '0.0.0.0', urlHost: DOCKER_HOST });
    const proxy = await startConnectProxy({
      host: '0.0.0.0',
      aliases: [DOCKER_HOST],
    });
    const name = await startContainer(IMAGE, {
      env: {
        AYUNIS_API_URL: core.apiUrl,
        AYUNIS_SETUP_TOKEN: core.issueSetupToken(),
        HTTPS_PROXY: `http://${DOCKER_HOST}:${proxy.port}`,
        NODE_EXTRA_CA_CERTS: CA_PATH,
      },
      files: { [CA_PATH]: await readFile(certPath, 'utf8') },
    });

    const first = await core.waitForSession(1);
    await docker('restart', name);
    await core.waitForSession(2);
    await core.revokeCredential();

    expect(proxy.tunnels).toContain(`${DOCKER_HOST}:${core.port}`);
    expect(first.manifest.capabilities).toEqual({
      files: 'read-only',
      shell: false,
    });
    expect(core.registrations).toBe(1);
    expect(await exitCode(name)).toBe(1);
    expect(await logs(name)).toContain(
      "Ayunis rejected the runner's credential",
    );
  });

  it('runs commands as the command user, without the credential or the runner environment', async () => {
    const { core: fake } = await startRunner(READ_WRITE_SHELL);
    const session = await fake.waitForSession(1);

    const identity = await bash(session, 'id -u; id -g');
    const capabilities = await bash(
      session,
      "grep -E '^Cap(Prm|Eff|Amb):' /proc/self/status",
    );
    const credential = await bash(
      session,
      'cat /var/lib/environment-runner/credential.json',
    );
    const environment = await bash(session, 'printenv');
    const processEnvironments = await bash(
      session,
      "cat /proc/[0-9]*/environ 2>/dev/null | tr '\\0' '\\n' | grep -c AYUNIS_ || true",
    );

    expect(session.manifest.tools.map((tool) => tool.name)).toEqual([
      'read',
      'write',
      'edit',
      'bash',
    ]);
    expect(identity.text.trim()).toBe('10002\n10000');
    expect(capabilities.text).toMatch(
      /^CapPrm:\s+0+\nCapEff:\s+0+\nCapAmb:\s+0+\n$/,
    );
    expect(credential.isError).toBe(true);
    expect(credential.text).toContain('Permission denied');
    expect(environment.text).not.toMatch(/AYUNIS_|PROXY|NODE_/);
    expect(environment.text).toContain('HOME=/home/command');
    expect(processEnvironments.text.trim()).toBe('0');
  });

  it('lets commands and file tools change each other’s files', async () => {
    const { core: fake } = await startRunner(READ_WRITE_SHELL);
    const session = await fake.waitForSession(1);

    await session.client.callTool({
      name: 'write',
      arguments: { path: 'by-tool.md', content: 'tool\n' },
    });
    const append = await bash(
      session,
      'echo command >> by-tool.md && echo created > by-command.md',
    );
    const edit = await session.client.callTool({
      name: 'edit',
      arguments: {
        path: 'by-command.md',
        edits: [{ oldText: 'created', newText: 'edited' }],
      },
    });
    const contents = await bash(session, 'cat by-tool.md by-command.md');

    expect(append.isError).toBe(false);
    expect(edit.isError).toBeFalsy();
    expect(contents.text).toBe('tool\ncommand\nedited\n');
  });

  it('keeps file tools out of the state directory while a command swaps a link into their path', async () => {
    const { core: fake, name } = await startRunner(READ_WRITE_SHELL);
    const session = await fake.waitForSession(1);
    // `swap` keeps changing between a real directory and a link to the state
    // directory, so a path checked as inside the working directory may lead
    // into the state directory by the time it is opened.
    const setup = await bash(
      session,
      'mkdir swap && echo decoy > swap/credential.json && ln -s /var/lib/environment-runner link && (setsid sh -c "while :; do mv -T --exchange swap link; done" >/dev/null 2>&1 &)',
    );

    const results: string[] = [];
    for (let round = 0; round < 100; round++) {
      const calls = Array.from({ length: 10 }, (_, index) =>
        session.client.callTool(
          index % 2 === 0
            ? { name: 'read', arguments: { path: 'swap/credential.json' } }
            : {
                name: 'write',
                arguments: { path: 'swap/credential.json', content: 'swapped' },
              },
        ),
      );
      for (const result of await Promise.all(calls)) results.push(text(result));
    }
    const credential = await docker(
      'exec',
      name,
      'cat',
      '/var/lib/environment-runner/credential.json',
    );

    expect(setup.isError).toBe(false);
    expect(
      results.filter((result) => /^(decoy|swapped)$/m.test(result)),
    ).not.toEqual([]);
    expect(
      results.filter((result) => result.includes(fake.environmentId)),
    ).toEqual([]);
    expect(credential).toContain(fake.environmentId);
  });

  it('starts with a locale the image does not have', async () => {
    const { core: fake, name } = await startRunner(READ_WRITE_SHELL, {
      env: { LANG: 'de_DE.UTF-8', LC_ALL: 'de_DE.UTF-8' },
    });

    const session = await Promise.race([
      fake.waitForSession(1),
      exitCode(name).then(async (code) => {
        throw new Error(`The runner exited with ${code}: ${await logs(name)}`);
      }),
    ]);
    const locale = await bash(session, 'echo "$LC_ALL"');

    expect(locale.text).toContain('de_DE.UTF-8');
  });

  it('refuses forbidden commands and kills a cancelled command', async () => {
    const { core: fake } = await startRunner(READ_WRITE_SHELL);
    const session = await fake.waitForSession(1);
    const controller = new AbortController();
    let updates = 0;

    const forbidden = await bash(session, 'rm -f anything');
    const call = session.client.callTool(
      { name: 'bash', arguments: { command: 'echo $$ > pid; sleep 60' } },
      {
        signal: controller.signal,
        onprogress: () => {
          if (++updates === 2) controller.abort('stopped');
        },
      },
    );
    await expect(call).rejects.toThrow();
    await new Promise((resolve) => setTimeout(resolve, 1000));
    const after = await bash(
      session,
      'test -e /proc/$(cat pid) && echo running || echo gone',
    );

    expect(forbidden.isError).toBe(true);
    expect(forbidden.text).toContain('forbidden command pattern');
    expect(after.text.trim()).toBe('gone');
  });

  it('refuses to start with files read-only and the shell on unless the working directory is mounted read-only', async () => {
    const { name } = await startRunner('shell:\n  enabled: true\n');

    expect(await exitCode(name)).toBe(1);
    expect(await logs(name)).toContain('Mount the working directory read-only');
  });

  it('offers no way to change a read-only mounted working directory', async () => {
    const { core: fake } = await startRunner('shell:\n  enabled: true\n', {
      dockerArgs: ['--mount', 'type=tmpfs,destination=/workspace,readonly'],
    });
    const session = await fake.waitForSession(1);

    const touch = await bash(session, 'touch /workspace/new.md');
    const write = await session.client.callTool({
      name: 'write',
      arguments: { path: 'new.md', content: 'x' },
    });

    expect(session.manifest.tools.map((tool) => tool.name)).toEqual([
      'read',
      'bash',
    ]);
    expect(touch.text).toContain('Read-only file system');
    expect(write.isError).toBe(true);
  });
});
