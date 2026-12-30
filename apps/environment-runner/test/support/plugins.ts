import fs from 'node:fs/promises';
import path from 'node:path';

const PLUGIN_SCHEMA =
  'https://agent-plugins.org/schemas/1.1.0/plugin.schema.json';
const MCP_SCHEMA = 'https://agent-plugins.org/schemas/1.1.0/mcp.schema.json';

export const FIXTURES = path.resolve(import.meta.dirname, '..', 'fixtures');
const STDIO_SERVER = path.join(FIXTURES, 'stdio-mcp-server.mjs');

/** Writes `files` (relative path → content) below `root`. */
export async function writeFiles(
  root: string,
  files: Readonly<Record<string, string>>,
): Promise<void> {
  for (const [file, content] of Object.entries(files)) {
    const target = path.join(root, file);
    await fs.mkdir(path.dirname(target), { recursive: true });
    await fs.writeFile(target, content);
  }
}

export function pluginJson(name: string, extra: object = {}): string {
  return JSON.stringify({ $schema: PLUGIN_SCHEMA, name, ...extra });
}

export function mcpJson(servers: object, schema = MCP_SCHEMA): string {
  return JSON.stringify({ $schema: schema, mcpServers: servers });
}

/**
 * The stdio server of the test plugins: `./bin/server` runs the fixture with
 * this Node binary, so the test doesn't depend on `node` being on the
 * runner's default PATH.
 */
export const STDIO_SERVER_ENTRY = {
  type: 'stdio',
  command: './bin/server',
  args: ['${PLUGIN_ROOT}/server.mjs', '--data=${PLUGIN_DATA}/cache'],
  env: { CONFIG: '${PLUGIN_ROOT}/config.json' },
};

/** A plugin with one skill and the fixture's stdio server as `local`. */
export async function writeStdioPlugin(
  root: string,
  name: string,
  servers: object = { local: STDIO_SERVER_ENTRY },
): Promise<void> {
  await writeFiles(root, {
    'plugin.json': pluginJson(name),
    'mcp.json': mcpJson(servers),
    'server.mjs': await fs.readFile(STDIO_SERVER, 'utf8'),
    'bin/server': `#!/bin/sh\nexec "${process.execPath}" "$@"\n`,
    [`skills/${name}-guide/SKILL.md`]: `---\nname: ${name}-guide\ndescription: How to use ${name}\n---\nCall the tools.\n`,
  });
  // The plugin's server command must be executable.
  // eslint-disable-next-line sonarjs/file-permissions
  await fs.chmod(path.join(root, 'bin', 'server'), 0o755);
}
