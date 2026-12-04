import type {
  Message,
  MessageContent,
  ToolUseContent,
} from '@ayunis/inference';
import { stripDisallowedNulls } from 'src/common/util/strip-disallowed-nulls';

interface ReplayedToolSchema {
  readonly name: string;
  readonly parameters: unknown;
}

/**
 * Replayed assistant tool calls keep whatever input the model originally
 * emitted — including schema-disallowed nulls from strict-mode providers.
 * Left in the history they teach the next turn's model to imitate the
 * pattern (regardless of provider), so outbound requests get copies with
 * those nulls removed. The given messages are never mutated; messages that
 * need no change pass through as the same instance.
 */
export function stripReplayedToolNulls(
  messages: Message[],
  tools: readonly ReplayedToolSchema[],
): Message[] {
  if (tools.length === 0) {
    return messages;
  }
  const parametersByName = new Map<string, unknown>(
    tools.map((tool) => [tool.name, tool.parameters]),
  );
  const sanitized = messages.map((message) =>
    message.role === 'assistant'
      ? sanitizeAssistantMessage(message, parametersByName)
      : message,
  );
  return sanitized.every((message, index) => message === messages[index])
    ? messages
    : sanitized;
}

function sanitizeAssistantMessage(
  message: Message,
  parametersByName: Map<string, unknown>,
): Message {
  const content = message.content.map((block): MessageContent =>
    block.type === 'tool_use'
      ? sanitizeToolUse(block, parametersByName)
      : block,
  );
  if (content.every((block, index) => block === message.content[index])) {
    return message;
  }
  return { ...message, content };
}

function sanitizeToolUse(
  block: ToolUseContent,
  parametersByName: Map<string, unknown>,
): ToolUseContent {
  if (!parametersByName.has(block.name)) {
    return block;
  }
  const stripped = stripDisallowedNulls(
    block.input,
    parametersByName.get(block.name),
  );
  if (stripped === block.input) {
    return block;
  }
  return { ...block, input: stripped };
}
