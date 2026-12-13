import type { GetThreadResponseDto } from '@ayunis/api-client/schemas';

type Message = GetThreadResponseDto['messages'][number];

/**
 * The messages after the last prompt: the answer that regenerating replaces.
 * Results a stopped run stored late for calls from before the prompt belong
 * to the earlier answer. The server picks the same messages.
 */
export function lastAnswerIds(
  messages: readonly Message[],
): ReadonlySet<string> {
  const lastPrompt = messages.map(({ role }) => role).lastIndexOf('user');
  if (lastPrompt === -1) return new Set();
  const earlierCalls = new Set(messages.slice(0, lastPrompt).flatMap(callIds));
  return new Set(
    messages
      .slice(lastPrompt + 1)
      .filter((message) => !answersOnly(message, earlierCalls))
      .map(({ id }) => id),
  );
}

function callIds(message: Message): string[] {
  if (message.role !== 'assistant') return [];
  return message.content.flatMap((content) =>
    content.type === 'tool_use' && 'id' in content ? [content.id] : [],
  );
}

function answersOnly(message: Message, calls: ReadonlySet<string>): boolean {
  return (
    message.role === 'tool' &&
    message.content.every(({ toolId }) => calls.has(toolId))
  );
}
