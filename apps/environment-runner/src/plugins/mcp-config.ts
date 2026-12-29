import { z } from 'zod';

import {
  describeIssues,
  extensionsSchema,
  parseJsonObject,
} from './plugin-json';
import { checkSchema } from './spec-version';
import { validateRemoteUrl, validateHeaders } from './remote-endpoint';

export interface StdioServerConfig {
  readonly type: 'stdio';
  readonly name: string;
  /** A bare executable name or a plugin-relative path starting with `./`. */
  readonly command: string;
  readonly args: readonly string[];
  readonly env: Readonly<Record<string, string>>;
  /** Unexpanded; undefined means the plugin root. */
  readonly cwd: string | undefined;
}

export interface HttpServerConfig {
  readonly type: 'streamable-http';
  readonly name: string;
  readonly url: URL;
  readonly headers: Readonly<Record<string, string>>;
}

export type ServerConfig = StdioServerConfig | HttpServerConfig;

export interface McpConfig {
  readonly servers: ServerConfig[];
  /** Entries that are skipped, with the reason. */
  readonly skipped: { readonly name: string; readonly reason: string }[];
}

const RESERVED_ENV = new Set(['PLUGIN_ROOT', 'PLUGIN_DATA']);
const ENV_NAME = /^[^=\0]+$/;
const CWD_FORM = /^(\.\/|\$\{PLUGIN_ROOT\}(\/|$)|\$\{PLUGIN_DATA\}(\/|$))/;

const noNul = (value: string) => !value.includes('\0');

const stdioSchema = z.strictObject({
  type: z.literal('stdio'),
  command: z
    .string()
    .min(1)
    .refine(noNul, 'must not contain NUL')
    .refine((command) => command.startsWith('./') || !command.includes('/'), {
      error:
        'must be a bare executable name or a plugin-relative path starting with "./"',
    }),
  args: z.array(z.string().refine(noNul, 'must not contain NUL')).optional(),
  env: z
    .record(z.string(), z.string().refine(noNul, 'must not contain NUL'))
    .optional(),
  cwd: z
    .string()
    .regex(
      CWD_FORM,
      'must start with "./", "${PLUGIN_ROOT}" or "${PLUGIN_DATA}"',
    )
    .refine(noNul, 'must not contain NUL')
    .optional(),
  extensions: extensionsSchema.optional(),
});

const remoteFields = {
  url: z.string().min(1),
  headers: z.record(z.string(), z.string()).optional(),
  extensions: extensionsSchema.optional(),
};
const httpSchema = z.strictObject({
  type: z.literal('streamable-http'),
  ...remoteFields,
});
const sseSchema = z.strictObject({ type: z.literal('sse'), ...remoteFields });

/**
 * Validates `mcp.json` against the plugin's Agent Plugins version. Throws
 * when the whole file is unusable, which disables MCP for the plugin; an
 * invalid or unsupported server entry is only skipped.
 */
export function parseMcpConfig(text: string, specVersion: string): McpConfig {
  const value = parseJsonObject(text, 'mcp.json');
  const schema = checkSchema(value.$schema, 'mcp');
  if (schema.kind === 'unsupported') throw new Error(schema.reason);
  if (schema.version !== specVersion) {
    throw new Error(
      `mcp.json targets Agent Plugins ${schema.version}, but plugin.json targets ${specVersion}.`,
    );
  }
  const unknown = Object.keys(value).filter(
    (key) => key !== '$schema' && key !== 'mcpServers',
  );
  if (unknown.length > 0) {
    throw new Error(
      `mcp.json has fields other than "$schema" and "mcpServers": ${unknown.slice(0, 5).join(', ')}`,
    );
  }
  const servers = value.mcpServers;
  if (
    typeof servers !== 'object' ||
    servers === null ||
    Array.isArray(servers)
  ) {
    throw new Error('"mcpServers" in mcp.json must be an object.');
  }
  const config: McpConfig = { servers: [], skipped: [] };
  for (const [name, entry] of Object.entries(servers)) {
    try {
      config.servers.push(parseServer(name, entry));
    } catch (error) {
      config.skipped.push({ name, reason: (error as Error).message });
    }
  }
  return config;
}

/** The server's configuration; throws why it is skipped. */
function parseServer(name: string, entry: unknown): ServerConfig {
  const type =
    typeof entry === 'object' && entry !== null && 'type' in entry
      ? entry.type
      : undefined;
  if (type === 'stdio') return parseStdio(name, entry);
  if (type === 'streamable-http') return parseHttp(name, entry);
  if (type === 'sse') {
    validate(sseSchema, entry);
    throw new Error(
      'It uses the legacy HTTP+SSE transport, which the environment runner does not support. Use streamable-http.',
    );
  }
  throw new Error(
    'Invalid configuration: "type" must be "stdio", "streamable-http" or "sse".',
  );
}

function validate<T>(schema: z.ZodType<T>, entry: unknown): T {
  const result = schema.safeParse(entry);
  if (!result.success) {
    throw new Error(`Invalid configuration: ${describeIssues(result.error)}`);
  }
  return result.data;
}

function parseStdio(name: string, entry: unknown): StdioServerConfig {
  const { command, args, env, cwd } = validate(stdioSchema, entry);
  const names = Object.keys(env ?? {});
  if (names.some((variable) => RESERVED_ENV.has(variable))) {
    throw new Error(
      'Invalid configuration: "env" must not set PLUGIN_ROOT or PLUGIN_DATA; the runner sets them.',
    );
  }
  const invalidName = names.find((variable) => !ENV_NAME.test(variable));
  if (invalidName !== undefined) {
    throw new Error(
      `Invalid configuration: "env" has an invalid variable name: ${invalidName.slice(0, 100)}`,
    );
  }
  return {
    type: 'stdio',
    name,
    command,
    args: args ?? [],
    env: env ?? {},
    cwd,
  };
}

function parseHttp(name: string, entry: unknown): HttpServerConfig {
  const config = validate(httpSchema, entry);
  return {
    type: 'streamable-http',
    name,
    url: validateRemoteUrl(config.url),
    headers: validateHeaders(config.headers ?? {}),
  };
}
