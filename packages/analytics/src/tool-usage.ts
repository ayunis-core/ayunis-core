/** The backend's `ToolType` values without a card; every other unknown name is an MCP tool. */
const BUILT_IN_TOOL_NAMES: ReadonlySet<string> = new Set<string>([
  'http',
  'source_query',
  'source_get_text',
  'knowledge_query',
  'knowledge_get_text',
  'recording_search',
  'recording_list',
  'recording_list_turns',
  'oparl_search',
  'oparl_get',
  'oparl_read_file',
  'oparl_list',
  'internet_search',
  'website_content',
  'code_execution',
  'activate_skill',
  'marketplace_search',
  'get_memory',
  'set_memory',
  'chat_list',
  'chat_read',
  'chat_grep',
  'send_notification',
  'finish_routine',
  'outlook__read_email',
  'outlook__read_attachment',
  'outlook__save_email_to_draft',
]);

export type ToolUsageKind =
  | 'knowledge_base'
  | 'source'
  | 'internet_search'
  | 'skill'
  | 'integration'
  | 'artifact';

/**
 * The tools a surface registers by name, such as its tool cards; a
 * registration with `createsArtifact: true` creates an artifact.
 */
export type SurfaceTools = ReadonlyMap<string, unknown>;

export function getToolUsageKind(
  toolName: string,
  surfaceTools: SurfaceTools,
): ToolUsageKind | null {
  const tool = surfaceTools.get(toolName);
  if (!tool && !BUILT_IN_TOOL_NAMES.has(toolName)) return 'integration';
  if (toolName.startsWith('knowledge_')) return 'knowledge_base';
  if (toolName.startsWith('source_')) return 'source';
  if (toolName === 'internet_search' || toolName === 'website_content') {
    return 'internet_search';
  }
  if (toolName === 'activate_skill') return 'skill';
  if (createsArtifact(tool)) return 'artifact';
  return null;
}

function createsArtifact(tool: unknown): boolean {
  return (
    typeof tool === 'object' &&
    tool !== null &&
    'createsArtifact' in tool &&
    tool.createsArtifact === true
  );
}
