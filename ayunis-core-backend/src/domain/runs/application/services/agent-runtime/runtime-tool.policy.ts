import { SURFACE_REGISTRY } from 'src/config/surface-registry';
import type { ToolType } from 'src/domain/tools/domain/value-objects/tool-type.enum';
import { CreateFileTool } from 'src/domain/tools/domain/tools/create-file-tool.entity';
import { ActivateSkillTool } from 'src/domain/tools/domain/tools/activate-skill-tool.entity';
import type { Tool } from 'src/domain/tools/domain/tool.entity';
import type { McpToolAllowance } from 'src/domain/mcp/domain/mcp-tool-allowance.entity';
import { McpIntegrationTool } from 'src/domain/tools/domain/tools/mcp-integration-tool.entity';
import { BarChartTool } from 'src/domain/tools/domain/tools/bar-chart-tool.entity';
import { CreateDiagramTool } from 'src/domain/tools/domain/tools/create-diagram-tool.entity';
import { CreateDocumentTool } from 'src/domain/tools/domain/tools/create-document-tool.entity';
import { EditDocumentTool } from 'src/domain/tools/domain/tools/edit-document-tool.entity';
import { FinishRoutineTool } from 'src/domain/tools/domain/tools/finish-routine-tool.entity';
import { LineChartTool } from 'src/domain/tools/domain/tools/line-chart-tool.entity';
import { MapTool } from 'src/domain/tools/domain/tools/map-tool.entity';
import { PieChartTool } from 'src/domain/tools/domain/tools/pie-chart-tool.entity';
import { UpdateDiagramTool } from 'src/domain/tools/domain/tools/update-diagram-tool.entity';
import { UpdateDocumentTool } from 'src/domain/tools/domain/tools/update-document-tool.entity';
import { UpdateSpreadsheetTool } from 'src/domain/tools/domain/tools/update-spreadsheet-tool.entity';
import { UpdateJsxTool } from 'src/domain/tools/domain/tools/update-jsx-tool.entity';
import { EditJsxTool } from 'src/domain/tools/domain/tools/edit-jsx-tool.entity';
import { EditDeckTool } from 'src/domain/tools/domain/tools/edit-deck-tool.entity';
import { OutlookReadEmailTool } from 'src/domain/tools/domain/tools/outlook/outlook-read-email-tool.entity';
import { OutlookReadAttachmentTool } from 'src/domain/tools/domain/tools/outlook/outlook-read-attachment-tool.entity';
import { ExcelReadRangeTool } from 'src/domain/tools/domain/tools/excel/excel-read-range-tool.entity';
import { AskUserTool } from 'src/domain/tools/domain/tools/ask-user-tool.entity';
import { CheckArtifactTool } from 'src/domain/tools/domain/tools/check-artifact-tool.entity';
import { CreateSkillTool } from 'src/domain/tools/domain/tools/create-skill-tool.entity';
import { EditSkillTool } from 'src/domain/tools/domain/tools/edit-skill-tool.entity';
import { InstallMarketplaceSkillTool } from 'src/domain/tools/domain/tools/install-marketplace-skill-tool.entity';
import { CreateRoutineTool } from 'src/domain/tools/domain/tools/create-routine-tool.entity';
import { EditRoutineTool } from 'src/domain/tools/domain/tools/edit-routine-tool.entity';
import { RequestEnvironmentTool } from 'src/domain/tools/domain/tools/request-environment-tool.entity';
import { RemoteEnvironmentTool } from 'src/domain/tools/domain/tools/remote-environment-tool.entity';

export function isAcknowledgementOnlyTool(tool: Tool): boolean {
  return (
    tool instanceof CreateFileTool ||
    tool instanceof BarChartTool ||
    tool instanceof LineChartTool ||
    tool instanceof MapTool ||
    tool instanceof PieChartTool
  );
}

const SURFACE_CLIENT_TOOLS = new Set<ToolType>(
  Object.values(SURFACE_REGISTRY).flatMap(({ clientTools }) => [
    ...clientTools,
  ]),
);

export function isExternallyHandledTool(tool: Tool): boolean {
  return (
    SURFACE_CLIENT_TOOLS.has(tool.type) || tool instanceof FinishRoutineTool
  );
}

/**
 * Tools whose card the user confirms: the card posts what was done, so the
 * model continues instead of the chat falling silent after the click.
 */
function isConfirmedInCardTool(tool: Tool): boolean {
  return (
    tool instanceof CreateSkillTool ||
    tool instanceof EditSkillTool ||
    tool instanceof InstallMarketplaceSkillTool ||
    tool instanceof CreateRoutineTool ||
    tool instanceof EditRoutineTool
  );
}

/**
 * Externally handled tools whose result the model needs: the run still ends
 * on the call, but no placeholder result is stored, so the call stays open
 * on the thread until the client posts its result and the run resumes.
 */
export function isAwaitingClientResultTool(tool: Tool): boolean {
  return (
    tool instanceof OutlookReadEmailTool ||
    tool instanceof OutlookReadAttachmentTool ||
    tool instanceof ExcelReadRangeTool ||
    tool instanceof AskUserTool ||
    tool instanceof CheckArtifactTool ||
    isConfirmedInCardTool(tool)
  );
}

/**
 * A valid call of a tool awaiting a client result settles with the runtime's
 * placeholder, which is not its result: when the run ends on that tool phase,
 * the placeholder is neither stored nor streamed. When the loop goes on
 * because a sibling call was invalid, the model has seen the placeholder, so
 * it is stored like any other result.
 */
export function awaitsClientResult(
  result: { toolName: string; isError?: boolean },
  endsRun: boolean,
  awaitingClientResultToolNames: ReadonlySet<string>,
): boolean {
  return (
    endsRun &&
    !result.isError &&
    awaitingClientResultToolNames.has(result.toolName)
  );
}

/**
 * Hybrid artifact tools hide their backend result behind a display
 * acknowledgement. create_spreadsheet preserves its result so consumers can
 * use the returned artifact ID for an exact, scoped detail request, and
 * create_jsx, update_jsx and edit_jsx so the model can keep working on the
 * artifact in the same run with the returned ID and version.
 */
export function isHybridArtifactTool(tool: Tool): boolean {
  return (
    tool instanceof CreateDocumentTool ||
    tool instanceof UpdateDocumentTool ||
    tool instanceof EditDocumentTool ||
    tool instanceof CreateDiagramTool ||
    tool instanceof UpdateDiagramTool ||
    tool instanceof UpdateSpreadsheetTool
  );
}

/**
 * Tools whose side effects sibling calls in the same turn may observe or race
 * with: skill activation changes the thread's sources and integrations, and
 * artifact updates rewrite an existing artifact's latest version.
 */
export function requiresExclusiveExecution(tool: Tool): boolean {
  return (
    tool instanceof ActivateSkillTool ||
    tool instanceof UpdateDocumentTool ||
    tool instanceof EditDocumentTool ||
    tool instanceof UpdateDiagramTool ||
    tool instanceof UpdateSpreadsheetTool ||
    tool instanceof UpdateJsxTool ||
    tool instanceof EditJsxTool ||
    tool instanceof EditDeckTool
  );
}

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
