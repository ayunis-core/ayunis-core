import { ApplicationError } from 'src/common/errors/base.error';
import { MCP_CONNECTION_UNAVAILABLE_MESSAGE } from 'src/domain/mcp/application/mcp-runtime-connection.error';
import { mcpIntegrationWarning } from 'src/domain/runs/application/util/mcp-integration-warning.util';
import type { IntegrationWarning } from 'src/domain/runs/domain/run-integration-warning';
import { ToolExecutionFailedError } from 'src/domain/tools/application/tools.errors';
import type { Tool } from 'src/domain/tools/domain/tool.entity';

export interface ToolFailure {
  /** What the model is told. */
  result: string;
  /** Why the call failed, for the chat to name the reason. */
  errorCode?: string;
  integrationWarning?: IntegrationWarning;
}

export function toToolFailure(error: unknown, tool: Tool): ToolFailure {
  const integrationWarning = mcpIntegrationWarning(error, tool);
  if (integrationWarning) {
    return { result: MCP_CONNECTION_UNAVAILABLE_MESSAGE, integrationWarning };
  }
  return {
    result:
      error instanceof ToolExecutionFailedError && error.exposeToLLM
        ? `The tool didn't provide any result due to the following error in tool usage: ${error.message}`
        : "The tool didn't provide any result due to an unknown error",
    errorCode: failureCode(error),
  };
}

function failureCode(error: unknown): string | undefined {
  if (error instanceof ToolExecutionFailedError) return error.reasonCode;
  return error instanceof ApplicationError ? error.code : undefined;
}
