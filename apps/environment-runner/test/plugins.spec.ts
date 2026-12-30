import fs from 'node:fs/promises';
import path from 'node:path';

import { afterEach, beforeEach, describe, expect, it } from 'vitest';

import type { RunnerConfig } from '@/config/runner-config';
import { FatalError } from '@/fatal-error';
import { preparePluginData } from '@/plugins/plugin-data';

import { FakeCore, type FakeSession } from './support/fake-core';
import { connect, shellConfig, tempDir, testConfig } from './support/harness';
import { startHttpMcpServer } from './support/http-mcp-server';
import {
  FIXTURES,
  mcpJson,
  pluginJson,
  STDIO_SERVER_ENTRY,
  writeFiles,
  writeStdioPlugin,
} from './support/plugins';

/** agentplugins/agent-plugins-example@7c4f388 without its README (MIT). */
const EXAMPLE_PLUGIN = path.join(FIXTURES, 'agent-plugins-example');

let core: FakeCore;

beforeEach(async () => {
  core = await FakeCore.start();
});

afterEach(async () => {
  await core.close();
});

async function connectWith(
  overrides: Partial<RunnerConfig>,
): Promise<{ session: FakeSession; stateDirectory: string }> {
  const stateDirectory = await tempDir();
  await connect(
    core,
    testConfig({
      workingDirectory: await tempDir(),
      stateDirectory,
      apiUrl: core.apiUrl,
      setupToken: core.issueSetupToken(),
      ...overrides,
    }),
  );
  const session = await core.waitForSession(1);
  await session.ready;
  return { session, stateDirectory };
}

function text(result: { content: unknown }): string {
  return (result.content as { text: string }[])
    .map((part) => part.text)
    .join('');
}

async function callText(
  session: FakeSession,
  name: string,
  args: Record<string, unknown> = {},
): Promise<string> {
  return text(await session.client.callTool({ name, arguments: args }));
}

describe('Agent Plugins', () => {
  it('offers the skills and tools of the example plugin and a plugin with a stdio server', async () => {
    const council = await tempDir(0o755);
    await writeStdioPlugin(council, 'council');

    const { session } = await connectWith({
      plugins: [EXAMPLE_PLUGIN, council],
    });
    const listed = await session.client.listTools();
    const echo = await callText(session, 'council__local__echo', {
      text: 'Schwimmbad',
    });
    const reference = await callText(session, 'read', {
      path: path.join(
        await fs.realpath(EXAMPLE_PLUGIN),
        'skills/migrate-agent-plugin/references/migration-guide.md',
      ),
    });

    expect(session.manifest.skills.map((skill) => skill.name)).toEqual([
      'migrate-agent-plugin',
      'council-guide',
    ]);
    expect(session.manifest.tools.map((tool) => tool.name)).toEqual([
      'read',
      'council__local__echo',
      'council__local__environment',
      'council__local__slow',
      'council__local__probe',
      'council__local__remember',
    ]);
    expect(session.manifest.tools[1]).toEqual({
      name: 'council__local__echo',
      title: 'Echo',
      description: 'Returns the given text.',
    });
    expect(
      listed.tools.find((tool) => tool.name === 'council__local__echo')
        ?.inputSchema,
    ).toMatchObject({ required: ['text'] });
    expect(echo).toBe('echo: Schwimmbad');
    expect(reference).toContain('Migration');
    expect(session.manifest.invalidItems).toEqual([]);
    expect(session.manifest.warnings).toBeUndefined();
  });

  it("starts stdio servers with expanded placeholders, a persistent PLUGIN_DATA and none of the runner's variables", async () => {
    const council = await tempDir(0o755);
    await writeStdioPlugin(council, 'council');
    process.env.AYUNIS_SETUP_TOKEN = 'never-passed-on';

    try {
      const { session, stateDirectory } = await connectWith({
        plugins: [council],
      });
      const described = JSON.parse(
        await callText(session, 'council__local__environment'),
      ) as Record<string, unknown>;
      const stored = await callText(session, 'council__local__remember', {
        secret: 'token-for-the-council-system',
      });

      const data = path.join(stateDirectory, 'plugin-data', 'council');
      expect(described).toMatchObject({
        PLUGIN_ROOT: council,
        PLUGIN_DATA: data,
        HOME: data,
        CONFIG: `${council}/config.json`,
        cwd: council,
        args: [`${council}/server.mjs`, `--data=${data}/cache`],
        runnerVariables: [],
      });
      expect(stored).toBe(path.join(data, 'secret.txt'));
      expect((await fs.stat(data)).mode & 0o777).toBe(0o700);
    } finally {
      delete process.env.AYUNIS_SETUP_TOKEN;
    }
  });

  it('forwards progress to Core and cancels the call in the plugin server', async () => {
    const council = await tempDir(0o755);
    await writeStdioPlugin(council, 'council');
    const { session, stateDirectory } = await connectWith({
      plugins: [council],
    });
    const controller = new AbortController();
    const messages: (string | undefined)[] = [];

    const call = session.client.callTool(
      { name: 'council__local__slow', arguments: {} },
      {
        signal: controller.signal,
        onprogress: (update) => {
          messages.push(update.message);
          if (messages.length === 2) controller.abort('stopped');
        },
      },
    );

    await expect(call).rejects.toThrow();
    const cancelled = path.join(
      stateDirectory,
      'plugin-data',
      'council',
      'cancelled',
    );
    await waitFor(() => fs.access(cancelled));
    expect(messages).toEqual(['step 1', 'step 2']);
  });

  it('skips invalid plugins, components and server entries with their reasons while everything else loads', async () => {
    const parent = await tempDir(0o755);
    const outside = path.join(await tempDir(), 'secret.md');
    await fs.writeFile(outside, '---\nname: leak\ndescription: x\n---\n');
    const plugin = (name: string) => path.join(parent, name);
    await writeStdioPlugin(plugin('council'), 'council', {
      local: STDIO_SERVER_ENTRY,
      escape: { type: 'stdio', command: './../council-escape' },
      cwd: { ...STDIO_SERVER_ENTRY, cwd: '${PLUGIN_ROOT}/..' },
      reserved: { ...STDIO_SERVER_ENTRY, env: { PLUGIN_DATA: '/tmp' } },
      missing: { type: 'stdio', command: 'no-such-mcp-server-command' },
      legacy: { type: 'sse', url: 'https://legacy.example.com/sse' },
      insecure: { type: 'streamable-http', url: 'http://ris.example.com/mcp' },
      unknown: { type: 'websocket', url: 'wss://example.com' },
    });
    await fs.mkdir(path.join(plugin('council'), 'skills/leak'));
    await fs.symlink(
      outside,
      path.join(plugin('council'), 'skills/leak/SKILL.md'),
    );
    await writeFiles(plugin('bad-name'), {
      'plugin.json': pluginJson('Bad_Name'),
    });
    await writeFiles(plugin('no-manifest'), { 'README.md': '# nothing' });
    await fs.mkdir(plugin('linked-manifest'));
    await fs.symlink(
      path.join(plugin('council'), 'plugin.json'),
      path.join(plugin('linked-manifest'), 'plugin.json'),
    );
    await writeFiles(plugin('mixed'), {
      'plugin.json': pluginJson('mixed', { hooks: [], commands: {} }),
      'hooks.json': '{}',
      'mcp.json': mcpJson(
        { local: STDIO_SERVER_ENTRY },
        'https://agent-plugins.org/schemas/1.0.0/mcp.schema.json',
      ),
      'skills/mixed-guide/SKILL.md':
        '---\nname: mixed-guide\ndescription: Still offered\n---\n',
    });
    await writeStdioPlugin(plugin('council-copy'), 'council');

    const { session } = await connectWith({
      plugins: [
        plugin('council'),
        plugin('bad-name'),
        plugin('no-manifest'),
        plugin('linked-manifest'),
        plugin('mixed'),
        plugin('council-copy'),
        plugin('does-not-exist'),
      ],
    });
    const echo = await callText(session, 'council__local__echo', {
      text: 'still works',
    });

    const reasons = session.manifest.invalidItems.map(
      (item) => `${item.name ?? item.path}: ${item.reason}`,
    );
    expect(echo).toBe('echo: still works');
    expect(session.manifest.skills.map((skill) => skill.name)).toEqual([
      'council-guide',
      'mixed-guide',
    ]);
    expect(
      session.manifest.tools.filter((tool) => tool.name !== 'read'),
    ).toHaveLength(5);
    expect(reasons).toEqual(
      expect.arrayContaining([
        expect.stringMatching(/^council\/leak: .*outside its directory/),
        expect.stringMatching(/^council: MCP server "escape" .*outside/),
        expect.stringMatching(/^council: MCP server "cwd" .*outside/),
        expect.stringMatching(
          /^council: MCP server "reserved" .*must not set PLUGIN_ROOT or PLUGIN_DATA/,
        ),
        expect.stringMatching(
          /^council: MCP server "missing" is skipped: .*ENOENT/,
        ),
        expect.stringMatching(
          /^council: MCP server "legacy" .*does not support/,
        ),
        expect.stringMatching(
          /^council: MCP server "insecure" .*must use https/,
        ),
        expect.stringMatching(/^council: MCP server "unknown" .*"type"/),
        expect.stringMatching(/bad-name: plugin.json is invalid: name:/),
        expect.stringMatching(/no-manifest: The directory has no plugin.json/),
        expect.stringMatching(/linked-manifest: plugin.json: .*outside/),
        expect.stringMatching(
          /^mixed: MCP servers of this plugin are disabled\. mcp.json targets Agent Plugins 1\.0\.0/,
        ),
        expect.stringMatching(/council-copy: Another plugin named council/),
        expect.stringMatching(
          /does-not-exist: Can't open the plugin directory/,
        ),
      ]),
    );
    expect(reasons).toHaveLength(14);
    expect(session.manifest.warnings).toEqual([
      expect.objectContaining({
        name: 'mixed',
        message: expect.stringContaining('"hooks"'),
      }),
      expect.objectContaining({
        name: 'mixed',
        message: expect.stringContaining('"commands"'),
      }),
      {
        name: 'mixed',
        path: path.join(plugin('mixed'), 'hooks.json'),
        message:
          'Hooks are not supported by the environment runner; hooks.json is ignored.',
      },
    ]);
  });

  it("keeps read inside a plugin's skills when the skills directory is replaced by a link", async () => {
    const council = await tempDir(0o755);
    await writeStdioPlugin(council, 'council', {});
    const { session, stateDirectory } = await connectWith({
      plugins: [council],
    });
    await fs.writeFile(path.join(stateDirectory, 'secret.txt'), 'credential');
    const skills = path.join(council, 'skills');
    await fs.rename(skills, path.join(council, 'skills-moved'));
    await fs.symlink(stateDirectory, skills);

    const result = await session.client.callTool({
      name: 'read',
      arguments: { path: path.join(skills, 'secret.txt') },
    });

    expect(result.isError).toBe(true);
    expect(text(result)).not.toContain('credential');
  });

  it('refuses a plugin the AI could change through the working directory', async () => {
    const workingDirectory = await tempDir();
    await writeStdioPlugin(path.join(workingDirectory, 'council'), 'council');

    const { session } = await connectWith({
      workingDirectory,
      files: 'read-write',
      plugins: [path.join(workingDirectory, 'council')],
    });

    expect(session.manifest.tools.map((tool) => tool.name)).toEqual([
      'read',
      'write',
      'edit',
    ]);
    expect(session.manifest.invalidItems[0]?.reason).toContain(
      'inside the working directory',
    );
  });

  it('refuses a plugin that links to code in a read-write working directory, also with the shell off', async () => {
    const workingDirectory = await tempDir();
    const council = path.join(await tempDir(0o755), 'council');
    await writeStdioPlugin(council, 'council');
    const shared = path.join(workingDirectory, 'shared.mjs');
    await fs.writeFile(shared, '');
    await fs.symlink(shared, path.join(council, 'shared.mjs'));

    const { session } = await connectWith({
      workingDirectory,
      files: 'read-write',
      plugins: [council],
    });

    expect(session.manifest.tools.map((tool) => tool.name)).toEqual([
      'read',
      'write',
      'edit',
    ]);
    expect(session.manifest.invalidItems[0]?.reason).toContain(
      `can change ${shared}`,
    );
  });
});

describe('streamable-http servers of plugins', () => {
  it('calls a server reachable from the runner and never sends configured headers through a redirect', async () => {
    const ris = await startHttpMcpServer();
    const elsewhere = await startHttpMcpServer();
    const moved = await startHttpMcpServer({
      redirectTo: `http://127.0.0.1:${elsewhere.port}/mcp`,
    });
    const ratsinfo = await tempDir(0o755);
    const headers = { 'X-Tenant': 'rathaus', 'Mcp-Session-Id': 'forged' };
    await writeFiles(ratsinfo, {
      'plugin.json': pluginJson('ratsinfo'),
      'mcp.json': mcpJson({
        ris: {
          type: 'streamable-http',
          url: `http://127.0.0.1:${ris.port}/mcp`,
          headers,
        },
        moved: {
          type: 'streamable-http',
          url: `http://localhost:${moved.port}/mcp`,
          headers,
        },
      }),
    });

    const { session } = await connectWith({ plugins: [ratsinfo] });
    const answer = await callText(session, 'ratsinfo__ris__lookup', {
      query: 'Schwimmbad 2024',
    });

    expect(answer).toBe('Decision about Schwimmbad 2024');
    expect(ris.requests[0]['x-tenant']).toBe('rathaus');
    expect(ris.requests.map((h) => h['mcp-session-id'])).not.toContain(
      'forged',
    );
    expect(moved.requests.length).toBeGreaterThan(0);
    expect(elsewhere.requests).toEqual([]);
    expect(session.manifest.invalidItems).toEqual([
      expect.objectContaining({
        reason: expect.stringContaining('MCP server "moved" is skipped'),
      }),
    ]);
  });
});

describe('plugin user', () => {
  it.each([
    [{ uid: 0, gid: 10_003 }, 'is root'],
    [{ uid: process.getuid?.() ?? 1, gid: 10_003 }, "runner's own user"],
    [{ uid: 10_003, gid: 65_534 }, "command user's group"],
  ])('refuses to run plugin servers as %o', async (pluginUser, problem) => {
    const config = testConfig({
      workingDirectory: await tempDir(),
      stateDirectory: await tempDir(),
      shell: shellConfig({ commandUser: { uid: 65_534, gid: 65_534 } }),
      pluginUser,
    });

    const prepared = preparePluginData(config, ['council']);

    await expect(prepared).rejects.toThrow(FatalError);
    await expect(prepared).rejects.toThrow(problem);
  });
});

async function waitFor(check: () => Promise<unknown>): Promise<void> {
  const deadline = Date.now() + 5000;
  for (;;) {
    try {
      await check();
      return;
    } catch (error) {
      if (Date.now() > deadline) throw error;
      await new Promise((resolve) => setTimeout(resolve, 50));
    }
  }
}
