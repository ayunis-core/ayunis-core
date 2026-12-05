import type {
  GetThreadResponseDto,
  ToolUseMessageContentResponseDto,
} from '@ayunis/api-client/schemas';
import {
  getToolUsageKind,
  type SurfaceTools,
  type ToolUsageKind,
} from './tool-usage';

type Message = GetThreadResponseDto['messages'][number];

/** Tool calls that did not end in an error, by kind; never names, arguments or results. */
export type ContextUseCounts = {
  knowledge_base_uses: number;
  source_uses: number;
  recording_uses: number;
  oparl_uses: number;
  internet_search_uses: number;
  integration_uses: number;
  skill_uses: number;
  artifact_uses: number;
  code_execution_uses: number;
  memory_uses: number;
  chat_history_uses: number;
};

/**
 * The result texts the backend and the agent runtime save for a tool call
 * that failed; the browser receives no other error flag for it.
 */
const FAILED_TOOL_RESULT =
  /^(The tool didn't provide any result due to |A tool with the name .* was not found\.|The run was aborted before this tool call was executed\.)/;

/** The kind of every tool call among the messages that returned a result without an error. */
export function successfulToolKinds(
  messages: Iterable<Message>,
  surfaceTools: SurfaceTools,
): ToolUsageKind[] {
  const results = new Map<string, string>();
  const calls: ToolUseMessageContentResponseDto[] = [];
  for (const message of messages) {
    if (message.role === 'tool') {
      message.content.forEach((content) =>
        results.set(content.toolId, content.result),
      );
    } else if (message.role === 'assistant') {
      message.content.forEach((content) => {
        if (content.type === 'tool_use') {
          calls.push(content as ToolUseMessageContentResponseDto);
        }
      });
    }
  }
  return calls.flatMap((call) => {
    const result = results.get(call.id);
    if (result === undefined || FAILED_TOOL_RESULT.test(result)) return [];
    const kind = getToolUsageKind(call.name, surfaceTools);
    return kind ? [kind] : [];
  });
}

export function contextUseCounts(
  kinds: readonly ToolUsageKind[],
): ContextUseCounts {
  const uses = (kind: ToolUsageKind) =>
    kinds.filter((used) => used === kind).length;
  return {
    knowledge_base_uses: uses('knowledge_base'),
    source_uses: uses('source'),
    recording_uses: uses('recording'),
    oparl_uses: uses('oparl'),
    internet_search_uses: uses('internet_search'),
    integration_uses: uses('integration'),
    skill_uses: uses('skill'),
    artifact_uses: uses('artifact'),
    code_execution_uses: uses('code_execution'),
    memory_uses: uses('memory'),
    chat_history_uses: uses('chat_history'),
  };
}
