import type { McpToolAllowance } from 'src/domain/mcp/domain/mcp-tool-allowance.entity';
import type { Tool } from 'src/domain/tools/domain/tool.entity';
import { McpIntegrationTool } from 'src/domain/tools/domain/tools/mcp-integration-tool.entity';
import {
  REMOTE_ENVIRONMENT_TOOL_PREFIX,
  RemoteEnvironmentTool,
} from 'src/domain/tools/domain/tools/remote-environment-tool.entity';
import { RequestEnvironmentTool } from 'src/domain/tools/domain/tools/request-environment-tool.entity';
import { ToolType } from 'src/domain/tools/domain/value-objects/tool-type.enum';

/**
 * Tools whose every call waits for the user's confirmation, in every profile,
 * and that the user can never always allow: requesting a remote environment
 * grants the chat access to the organization's systems, and the tools of a
 * remote environment its admins chose to have confirmed act on them.
 */
export function alwaysRequiresApproval(tool: Tool): boolean {
  return (
    tool instanceof RequestEnvironmentTool ||
    (tool instanceof RemoteEnvironmentTool && tool.requiresConfirmation)
  );
}

/**
 * Whether the user may skip the confirmation of later calls of this tool. A
 * held call stores only the tool's name, so this covers every tool of a
 * remote environment, whatever its confirmation setting is by now.
 */
export function canBeAlwaysAllowed(toolName: string): boolean {
  return (
    toolName !== (ToolType.REQUEST_ENVIRONMENT as string) &&
    !toolName.startsWith(REMOTE_ENVIRONMENT_TOOL_PREFIX)
  );
}

/**
 * Calls to an MCP tool wait for the user's confirmation unless the user always
 * allowed that tool of that integration. Tool annotations such as
 * `readOnlyHint` are ignored: servers report them unverified.
 */
export function requiresApproval(
  tool: Tool,
  allowances: readonly McpToolAllowance[],
): boolean {
  return (
    tool instanceof McpIntegrationTool &&
    !allowances.some(
      (allowance) =>
        allowance.integrationId === tool.integrationId &&
        allowance.toolName === tool.originalName,
    )
  );
}
