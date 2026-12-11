import {
  answeredToolCallIds,
  latestToolMessages,
  listClientToolCalls,
  type ClientToolMessage,
} from '@/conversation/shared/lib/client-tool-messages.ts';
import { ASK_USER_TOOL_NAME } from '@/conversation/features/ask-user/model/ask-user';

/**
 * Whether a composer message can answer a waiting question card: only plain
 * text, since images or a picked skill have no place in the card's result.
 */
export function isPlainReply(input: {
  readonly images?: readonly unknown[];
  readonly skillId?: string;
}): boolean {
  return !input.images?.length && !input.skillId;
}

/** The id of the question card the chat is waiting on, if any. */
export function openAskUserCallId(
  messages: readonly ClientToolMessage[],
): string | null {
  const turn = latestToolMessages(messages);
  const answered = answeredToolCallIds(turn);
  const open = listClientToolCalls(turn).find(
    (call) => call.name === ASK_USER_TOOL_NAME && !answered.has(call.id),
  );
  return open?.id ?? null;
}
