import type {
  WorkspaceTool,
  WorkspaceToolName,
  WorkspaceToolProgress,
} from '@ayunis/workspace-tools';
import type { Progress } from '@modelcontextprotocol/client';
import {
  type CallToolResult,
  type Protocol,
  // The low-level server takes the tools' JSON schemas as they are and lets
  // calls to unavailable tools get a refusal that names the host's limit;
  // plugin tools are passed through the same way.
  // eslint-disable-next-line sonarjs/deprecation
  Server,
  type ServerContext,
  type Tool,
} from '@modelcontextprotocol/server';

import type { RunnerConfig } from '@/config/runner-config';
import type { PluginTool } from '@/plugins/plugin-servers';

const RUNNER_SERVER_NAME = 'ayunis-environment-runner';

/** Why a built-in tool is missing, so a call to it gets a clear refusal. */
export function unavailableToolReasons(
  config: RunnerConfig,
): ReadonlyMap<string, string> {
  const reasons = new Map<WorkspaceToolName, string>();
  if (config.files === 'read-only') {
    const reason =
      'The host made the files of this environment read-only; they can only be read.';
    reasons.set('write', reason);
    reasons.set('edit', reason);
  }
  if (config.shell === undefined) {
    reasons.set(
      'bash',
      'The host turned the shell off for this environment; commands can not be run.',
    );
  }
  return reasons;
}

interface ToolServerOptions {
  readonly tools: readonly WorkspaceTool[];
  readonly pluginTools?: readonly PluginTool[];
  readonly unavailable: ReadonlyMap<string, string>;
  readonly version: string;
}

/**
 * The runner's single MCP server: lists the built-in and plugin tools and
 * runs calls, reporting progress and stopping a call when Core cancels it.
 */
export function createToolServer(
  options: ToolServerOptions,
): Protocol<ServerContext> {
  const pluginTools = new Map(
    (options.pluginTools ?? []).map((tool) => [tool.name, tool]),
  );
  // eslint-disable-next-line sonarjs/deprecation
  const server = new Server(
    { name: RUNNER_SERVER_NAME, version: options.version },
    { capabilities: { tools: {} } },
  );
  server.setRequestHandler('tools/list', () => ({
    tools: [
      ...options.tools.map((tool): Tool => ({
        name: tool.name,
        description: tool.description,
        inputSchema: tool.inputSchema as Tool['inputSchema'],
      })),
      ...[...pluginTools.values()].map((tool) => tool.definition),
    ],
  }));
  const callBuiltIn = builtInCaller(options, [...pluginTools.keys()]);
  server.setRequestHandler('tools/call', async (request, ctx) => {
    const { name, arguments: input } = request.params;
    const pluginTool = pluginTools.get(name);
    if (pluginTool === undefined) {
      return server.projectCallToolResult(
        await callBuiltIn(name, input ?? {}, ctx),
        undefined,
      );
    }
    const result = await pluginTool.call(input ?? {}, {
      signal: ctx.mcpReq.signal,
      onProgress: pluginProgressReporter(ctx),
    });
    return server.projectCallToolResult(
      result,
      pluginTool.definition.outputSchema,
    );
  });
  return server;
}

function builtInCaller(
  options: ToolServerOptions,
  pluginToolNames: readonly string[],
) {
  const tools = new Map(options.tools.map((tool) => [tool.name, tool]));
  return async (
    name: string,
    input: Record<string, unknown>,
    ctx: ServerContext,
  ): Promise<CallToolResult> => {
    const tool = tools.get(name as WorkspaceToolName);
    if (tool === undefined) {
      return errorResult(
        options.unavailable.get(name) ??
          `Unknown tool ${name}. Available tools: ${[...tools.keys(), ...pluginToolNames].join(', ')}.`,
      );
    }
    const result = await tool.execute(input, {
      signal: ctx.mcpReq.signal,
      onProgress: progressReporter(ctx),
    });
    return {
      content: [{ type: 'text', text: result.text }],
      isError: result.isError,
    };
  };
}

function errorResult(text: string): CallToolResult {
  return { content: [{ type: 'text', text }], isError: true };
}

function progressReporter(
  ctx: ServerContext,
): ((progress: WorkspaceToolProgress) => void) | undefined {
  const notify = progressNotifier(ctx);
  if (notify === undefined) return undefined;
  return ({ elapsedMs, outputBytes }) =>
    notify({
      progress: elapsedMs,
      message: `Running for ${Math.round(elapsedMs / 1000)} s, ${outputBytes} bytes of output so far`,
    });
}

/** Passes a plugin server's progress on to Core under Core's token. */
function pluginProgressReporter(
  ctx: ServerContext,
): ((progress: Progress) => void) | undefined {
  const notify = progressNotifier(ctx);
  if (notify === undefined) return undefined;
  return ({ progress, total, message }) =>
    notify({
      progress,
      ...(total !== undefined && { total }),
      ...(message !== undefined && { message }),
    });
}

function progressNotifier(
  ctx: ServerContext,
): ((progress: Progress) => void) | undefined {
  const progressToken = ctx.mcpReq._meta?.progressToken;
  if (progressToken === undefined) return undefined;
  return (progress) => {
    ctx.mcpReq
      .notify({
        method: 'notifications/progress',
        params: { progressToken, ...progress },
      })
      .catch(() => undefined);
  };
}
