import fs, { readFile } from 'node:fs/promises';
import path from 'node:path';

import { afterEach, beforeAll, describe, expect, it } from 'vitest';

import { FakeCore, type FakeSession } from './support/fake-core';
import { selfSignedCertificate, startConnectProxy } from './support/network';
import { docker, exitCode, logs, startContainer } from './support/docker';
import { tempDir } from './support/harness';
import { startHttpMcpServer } from './support/http-mcp-server';
import { FIXTURES, writeFiles, writeStdioPlugin } from './support/plugins';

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
  options: {
    dockerArgs?: string[];
    env?: Record<string, string>;
    files?: Record<string, string>;
    directories?: Record<string, string>;
  } = {},
) {
  core = await FakeCore.start({ host: '0.0.0.0', urlHost: DOCKER_HOST });
  const name = await startContainer(IMAGE, {
    env: {
      AYUNIS_API_URL: core.apiUrl,
      AYUNIS_SETUP_TOKEN: core.issueSetupToken(),
      ...options.env,
    },
    files: { [CONFIG_PATH]: config, ...options.files },
    directories: options.directories,
    dockerArgs: options.dockerArgs,
  });
  return { core, name };
}

/**
 * /opt/plugins in the container: the Agent Plugins example; `council`, whose
 * stdio server runs with the image's node and which connects to `ris` over
 * HTTPS on the Docker host; and `shared`, which the command user may change.
 */
async function stagePlugins(risUrl: string): Promise<string> {
  const plugins = await tempDir(0o755);
  await fs.cp(
    path.join(FIXTURES, 'agent-plugins-example'),
    path.join(plugins, 'example'),
    { recursive: true },
  );
  const council = path.join(plugins, 'council');
  await writeStdioPlugin(council, 'council', {
    local: {
      type: 'stdio',
      command: 'node',
      args: ['${PLUGIN_ROOT}/server.mjs'],
      cwd: '${PLUGIN_DATA}',
    },
    ris: {
      type: 'streamable-http',
      url: risUrl,
      headers: { 'X-Tenant': 'rathaus' },
    },
  });
  await writeFiles(council, { 'hooks.json': '{}' });
  const shared = path.join(plugins, 'shared');
  await writeStdioPlugin(shared, 'shared', {});
  await openForAll(plugins);
  // Anyone may change this plugin's skill, so the AI's commands could too.
  // eslint-disable-next-line sonarjs/file-permissions
  await fs.chmod(path.join(shared, 'skills/shared-guide/SKILL.md'), 0o666);
  return plugins;
}

/** Files readable and directories enterable by the container's users. */
async function openForAll(directory: string): Promise<void> {
  // The container users must be able to read the plugins copied in.
  // eslint-disable-next-line sonarjs/file-permissions
  await fs.chmod(directory, 0o755);
  for (const entry of await fs.readdir(directory, { withFileTypes: true })) {
    const target = path.join(entry.parentPath, entry.name);
    if (entry.isDirectory()) await openForAll(target);
    // eslint-disable-next-line sonarjs/file-permissions
    else await fs.chmod(target, 0o755);
  }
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

  it('loads Agent Plugins: stdio servers run as the plugin user with private PLUGIN_DATA, remote servers are reached from the runner', async () => {
    const { certPath, tls } = await selfSignedCertificate([DOCKER_HOST]);
    const ris = await startHttpMcpServer({ host: '0.0.0.0', tls });
    const plugins = await stagePlugins(
      `https://${DOCKER_HOST}:${ris.port}/mcp`,
    );
    const { core: fake, name } = await startRunner(
      `${READ_WRITE_SHELL}plugins:\n  - /opt/plugins/example\n  - /opt/plugins/council\n  - /opt/plugins/shared\n`,
      {
        env: { NODE_EXTRA_CA_CERTS: CA_PATH },
        files: { [CA_PATH]: await readFile(certPath, 'utf8') },
        directories: { '/opt/plugins': plugins },
      },
    );
    const session = await fake.waitForSession(1);
    const call = async (name: string, args: Record<string, unknown> = {}) =>
      text(await session.client.callTool({ name, arguments: args }));

    const server = JSON.parse(await call('council__local__environment')) as {
      uid: number;
      gid: number;
      cwd: string;
      PLUGIN_DATA: string;
      runnerVariables: string[];
    };
    const secretFile = await call('council__local__remember', {
      secret: 'token-for-the-council-system',
    });
    const credential = await call('council__local__probe', {
      path: '/var/lib/environment-runner/credential.json',
    });
    const commandRead = await bash(session, `cat ${secretFile}`);
    const commandList = await bash(session, 'ls /var/lib/environment-runner');
    const commandGroups = await bash(session, 'id -G');
    const skill = await session.client.callTool({
      name: 'read',
      arguments: {
        path: '/opt/plugins/example/skills/migrate-agent-plugin/SKILL.md',
      },
    });
    const decision = await call('council__ris__lookup', {
      query: 'Schwimmbad',
    });

    expect(session.manifest.skills.map((s) => s.name)).toEqual([
      'migrate-agent-plugin',
      'council-guide',
    ]);
    expect(session.manifest.tools.map((tool) => tool.name)).toEqual(
      expect.arrayContaining(['council__local__echo', 'council__ris__lookup']),
    );
    expect(session.manifest.invalidItems).toEqual([
      expect.objectContaining({
        name: 'shared',
        reason: expect.stringContaining(
          'the command user can change /opt/plugins/shared/skills/shared-guide/SKILL.md',
        ),
      }),
    ]);
    expect(session.manifest.warnings).toEqual([
      expect.objectContaining({
        name: 'council',
        message: expect.stringContaining('hooks.json is ignored'),
      }),
    ]);
    expect(server).toMatchObject({
      uid: 10003,
      gid: 10003,
      PLUGIN_DATA: '/var/lib/environment-runner/plugin-data/council',
      cwd: '/var/lib/environment-runner/plugin-data/council',
      runnerVariables: [],
    });
    expect(secretFile).toBe(
      '/var/lib/environment-runner/plugin-data/council/secret.txt',
    );
    expect(credential).toBe('EACCES');
    expect(commandRead.isError).toBe(true);
    expect(commandRead.text).toContain('Permission denied');
    expect(commandList.text).toContain('Permission denied');
    expect(commandGroups.text.trim()).toBe('10000');
    expect(skill.isError).toBeFalsy();
    expect(text(skill)).toContain('name: migrate-agent-plugin');
    expect(decision).toBe('Decision about Schwimmbad');
    expect(ris.requests[0]['x-tenant']).toBe('rathaus');
    expect(await logs(name)).toContain(
      '[council/local] fixture server started',
    );
  });
});
