import path from 'node:path';

import { toolNameSchema } from '@ayunis/environment-protocol';
import {
  type CallToolResult,
  Client,
  type Progress,
  StreamableHTTPClientTransport,
  type Tool,
  type Transport,
} from '@modelcontextprotocol/client';
import {
  type Dispatcher,
  fetch as undiciFetch,
  type RequestInit as UndiciRequestInit,
} from 'undici';

import type { RunnerConfig } from '@/config/runner-config';
import { describeError, type Logger } from '@/log';
import type { Findings, LoadedPlugin } from './load-plugins';
import type { HttpServerConfig, ServerConfig } from './mcp-config';
import { resolveStdioLaunch } from './stdio-launch';
import { StdioProcessTransport } from './stdio-transport';

const STARTUP_TIMEOUT_MS = 30_000;
/**
 * A safety net only: Core cancels calls by its own limits, and a call ends
 * when Core's session closes.
 */
const CALL_TIMEOUT_MS = 60 * 60_000;
const CLIENT_INFO = { name: 'ayunis-environment-runner', version: '1' };
/**
 * Results are posted to Ayunis, whose request size is limited; a larger
 * result is replaced by an error instead of being sent.
 */
const MAX_RESULT_LENGTH = 1_000_000;
/** A server's error message is shown to the model; long ones are cut. */
const MAX_ERROR_LENGTH = 10_000;

interface PluginToolContext {
  readonly signal: AbortSignal;
  readonly onProgress?: (progress: Progress) => void;
}

export interface PluginTool {
  /** `<plugin>__<server>__<tool>`, unique across the environment. */
  readonly name: string;
  readonly plugin: string;
  /** The plugin's `mcp.json`, where the tool's server is configured. */
  readonly configPath: string;
  /** The server's definition under the namespaced name. */
  readonly definition: Tool;
  call(
    args: Record<string, unknown>,
    context: PluginToolContext,
  ): Promise<CallToolResult>;
}

export interface PluginServers {
  readonly tools: readonly PluginTool[];
  close(): Promise<void>;
}

export interface StartOptions {
  readonly config: RunnerConfig;
  readonly dataDirectories: ReadonlyMap<string, string>;
  readonly dispatcher: Dispatcher;
  readonly findings: Findings;
  readonly logger: Logger;
}

interface ServerRef {
  readonly plugin: LoadedPlugin;
  readonly server: ServerConfig;
}

/**
 * Starts or connects every server of the loaded plugins and lists its tools.
 * A server that fails is skipped and reported; the others still load.
 */
export async function startPluginServers(
  plugins: readonly LoadedPlugin[],
  options: StartOptions,
): Promise<PluginServers> {
  const refs = plugins.flatMap((plugin) =>
    plugin.servers.map((server) => ({ plugin, server })),
  );
  const started = await Promise.allSettled(
    refs.map((ref) => connectServer(ref, options)),
  );
  const connected: ConnectedServer[] = [];
  const tools: PluginTool[] = [];
  started.forEach((outcome, index) => {
    const ref = refs[index];
    if (outcome.status === 'rejected') {
      reportServer(options.findings, ref, startFailure(outcome.reason));
      return;
    }
    connected.push(outcome.value);
    tools.push(...namespacedTools(ref, outcome.value, options.findings));
  });
  return {
    tools,
    close: async () => {
      await Promise.allSettled(connected.map((server) => server.stop()));
    },
  };
}

interface ConnectedServer {
  readonly client: Client;
  readonly tools: readonly Tool[];
  readonly isRunning: () => boolean;
  /** Stops the server on purpose, without reporting it as stopped. */
  readonly stop: () => Promise<void>;
}

async function connectServer(
  ref: ServerRef,
  options: StartOptions,
): Promise<ConnectedServer> {
  const transport = await createTransport(ref, options);
  const client = new Client(CLIENT_INFO, { capabilities: {} });
  let running = true;
  client.onclose = () => {
    if (!running) return;
    running = false;
    options.logger.warn(
      `The MCP server "${ref.server.name}" of plugin ${ref.plugin.name} stopped; its tools fail until the runner restarts.`,
    );
  };
  try {
    await client.connect(transport, { timeout: STARTUP_TIMEOUT_MS });
    const { tools } = await client.listTools(undefined, {
      timeout: STARTUP_TIMEOUT_MS,
    });
    return {
      client,
      tools,
      isRunning: () => running,
      stop: () => {
        running = false;
        return client.close();
      },
    };
  } catch (error) {
    running = false;
    await client.close().catch(() => undefined);
    throw error;
  }
}

async function createTransport(
  { plugin, server }: ServerRef,
  options: StartOptions,
): Promise<Transport> {
  if (server.type === 'streamable-http') {
    return createHttpTransport(server, options.dispatcher);
  }
  const data = options.dataDirectories.get(plugin.name);
  if (data === undefined) throw new Error('PLUGIN_DATA was not prepared.');
  const launch = await resolveStdioLaunch(server, { root: plugin.root, data });
  return new StdioProcessTransport({
    launch,
    user: options.config.pluginUser,
    onStderrLine: (line) =>
      options.logger.info(`[${plugin.name}/${server.name}] ${line}`),
  });
}

/**
 * Connects from the runner, inside the host's network. Configured headers
 * never follow a redirect to another origin: redirects fail the request.
 */
function createHttpTransport(
  server: HttpServerConfig,
  dispatcher: Dispatcher,
): Transport {
  return new StreamableHTTPClientTransport(server.url, {
    requestInit: { headers: server.headers },
    fetch: (url, init) =>
      undiciFetch(url, {
        // The SDK passes the standard RequestInit, which undici accepts.
        ...(init as UndiciRequestInit),
        redirect: 'error',
        dispatcher,
      }),
  });
}

function namespacedTools(
  ref: ServerRef,
  server: ConnectedServer,
  findings: Findings,
): PluginTool[] {
  const tools: PluginTool[] = [];
  for (const tool of server.tools) {
    const name = [ref.plugin.name, ref.server.name, tool.name]
      .map((part) => part.replace(/[^A-Za-z0-9_.-]/g, '_'))
      .join('__');
    if (!toolNameSchema.safeParse(name).success) {
      reportServer(
        findings,
        ref,
        `Its tool "${tool.name.slice(0, 100)}" is skipped: the name ${name.slice(0, 140)} is longer than 128 characters.`,
        false,
      );
      continue;
    }
    tools.push(pluginTool(ref, server, tool, name));
  }
  return tools;
}

function pluginTool(
  ref: ServerRef,
  server: ConnectedServer,
  tool: Tool,
  name: string,
): PluginTool {
  const label = `"${ref.server.name}" of plugin ${ref.plugin.name}`;
  return {
    name,
    plugin: ref.plugin.name,
    configPath: mcpConfigPath(ref.plugin),
    definition: { ...tool, name },
    call: async (args, { signal, onProgress }) => {
      if (!server.isRunning()) {
        return errorResult(
          `The MCP server ${label} is not running. The host has to restart the environment runner.`,
        );
      }
      try {
        const result = await server.client.callTool(
          { name: tool.name, arguments: args },
          {
            signal,
            onprogress: onProgress,
            timeout: CALL_TIMEOUT_MS,
            resetTimeoutOnProgress: true,
            toolDefinition: tool,
          },
        );
        if (JSON.stringify(result).length > MAX_RESULT_LENGTH) {
          return errorResult(
            `The result of the tool ${tool.name} of the MCP server ${label} is larger than ${MAX_RESULT_LENGTH} characters and can't be passed on. Ask for less at once.`,
          );
        }
        return result;
      } catch (error) {
        return errorResult(
          `The tool ${tool.name} of the MCP server ${label} failed: ${describeError(error).slice(0, MAX_ERROR_LENGTH)}`,
        );
      }
    },
  };
}

function reportServer(
  findings: Findings,
  { plugin, server }: ServerRef,
  reason: string,
  skipped = true,
): void {
  findings.invalidItems.push({
    kind: 'plugin',
    name: plugin.name,
    path: mcpConfigPath(plugin),
    reason: skipped
      ? `MCP server "${server.name}" is skipped: ${reason}`
      : `MCP server "${server.name}": ${reason}`,
  });
}

function startFailure(error: unknown): string {
  const message = describeError(error);
  const code =
    typeof error === 'object' && error !== null && 'code' in error
      ? error.code
      : undefined;
  return code === 'EPERM'
    ? `${message}. The runner can't switch to the plugin user: it needs the SETUID and SETGID capabilities (Docker's defaults) and no no-new-privileges.`
    : message;
}

function mcpConfigPath(plugin: LoadedPlugin): string {
  return path.join(plugin.root, 'mcp.json');
}

function errorResult(text: string): CallToolResult {
  return { content: [{ type: 'text', text }], isError: true };
}
