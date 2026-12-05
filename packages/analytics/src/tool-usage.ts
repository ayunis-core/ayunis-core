export type ToolUsageKind =
  | 'knowledge_base'
  | 'source'
  | 'recording'
  | 'oparl'
  | 'internet_search'
  | 'skill'
  | 'integration'
  | 'artifact'
  | 'code_execution'
  | 'memory'
  | 'chat_history';

/**
 * The backend's `ToolType` values without a card, by the context they use;
 * every other unknown name is an MCP tool.
 */
const BUILT_IN_TOOL_KINDS: ReadonlyMap<string, ToolUsageKind | null> = new Map<
  string,
  ToolUsageKind | null
>([
  ['http', null],
  ['source_query', 'source'],
  ['source_get_text', 'source'],
  ['knowledge_query', 'knowledge_base'],
  ['knowledge_get_text', 'knowledge_base'],
  ['recording_search', 'recording'],
  ['recording_list', 'recording'],
  ['recording_list_turns', 'recording'],
  ['oparl_search', 'oparl'],
  ['oparl_get', 'oparl'],
  ['oparl_read_file', 'oparl'],
  ['oparl_list', 'oparl'],
  ['internet_search', 'internet_search'],
  ['website_content', 'internet_search'],
  ['code_execution', 'code_execution'],
  ['activate_skill', 'skill'],
  ['marketplace_search', null],
  ['get_memory', 'memory'],
  ['set_memory', 'memory'],
  ['chat_list', 'chat_history'],
  ['chat_read', 'chat_history'],
  ['chat_grep', 'chat_history'],
  ['send_notification', null],
  ['finish_routine', null],
  ['outlook__read_email', null],
  ['outlook__read_attachment', null],
  ['outlook__save_email_to_draft', null],
]);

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
  const builtInKind = BUILT_IN_TOOL_KINDS.get(toolName);
  if (builtInKind) return builtInKind;
  if (createsArtifact(tool)) return 'artifact';
  if (!tool && builtInKind === undefined) return 'integration';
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
