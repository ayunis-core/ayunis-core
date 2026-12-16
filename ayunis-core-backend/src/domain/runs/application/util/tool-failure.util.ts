import { ApplicationError } from 'src/common/errors/base.error';
import { MCP_CONNECTION_UNAVAILABLE_MESSAGE } from 'src/domain/mcp/application/mcp-runtime-connection.error';
import { mcpIntegrationWarning } from 'src/domain/runs/application/util/mcp-integration-warning.util';
import { RunFairUseNotice } from 'src/domain/runs/domain/run-fair-use-notice';
import type { IntegrationWarning } from 'src/domain/runs/domain/run-integration-warning';
import { ToolExecutionFailedError } from 'src/domain/tools/application/tools.errors';
import type { Tool } from 'src/domain/tools/domain/tool.entity';
import { FairUseLimitReachedError } from 'src/iam/quotas/application/quotas.errors';

const TOOL_ERROR_PREFIX =
  "The tool didn't provide any result due to the following error in tool usage:";

export interface ToolFailure {
  /** What the model is told. */
  result: string;
  /** Why the call failed, for the chat to name the reason. */
  errorCode?: string;
  integrationWarning?: IntegrationWarning;
  /** Set when fair use refused the tool's paid work; the model gets the refusal's message, which names no amount. */
  fairUseNotice?: RunFairUseNotice;
}

export function toToolFailure(error: unknown, tool: Tool): ToolFailure {
  const integrationWarning = mcpIntegrationWarning(error, tool);
  if (integrationWarning) {
    return { result: MCP_CONNECTION_UNAVAILABLE_MESSAGE, integrationWarning };
  }
  if (error instanceof FairUseLimitReachedError) {
    const { availableAt, window } = error.metadata;
    return {
      result: `${TOOL_ERROR_PREFIX} ${error.message}`,
      errorCode: error.code,
      fairUseNotice: new RunFairUseNotice({ availableAt, window }),
    };
  }
  return {
    result:
      error instanceof ToolExecutionFailedError && error.exposeToLLM
        ? `${TOOL_ERROR_PREFIX} ${error.message}`
        : "The tool didn't provide any result due to an unknown error",
    errorCode: failureCode(error),
  };
}

function failureCode(error: unknown): string | undefined {
  if (error instanceof ToolExecutionFailedError) return error.reasonCode;
  return error instanceof ApplicationError ? error.code : undefined;
}
