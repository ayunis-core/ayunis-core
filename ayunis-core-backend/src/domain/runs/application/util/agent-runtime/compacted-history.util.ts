import type { Message } from 'src/domain/messages/domain/message.entity';
import { TextMessageContent } from 'src/domain/messages/domain/message-contents/text-message-content.entity';
import { UserMessage } from 'src/domain/messages/domain/messages/user-message.entity';
import type { ThreadCompaction } from 'src/domain/threads/domain/thread-compaction.entity';
import type { Thread } from 'src/domain/threads/domain/thread.entity';

const SUMMARY_PREAMBLE =
  'The earlier part of this conversation was summarized to fit the ' +
  'context window. The summary replaces those messages:';

/**
 * The thread's history as the model sees it. With a compaction, its summary
 * replaces the messages up to and including the cut. The summary message is
 * built from stored text only, so it is byte-identical on every run and keeps
 * the provider's prompt cache stable.
 */
export function compactedHistory(
  thread: Pick<Thread, 'messages' | 'compaction'>,
): Message[] {
  const { messages, compaction } = thread;
  if (!compaction) return messages;
  const cutIndex = messages.findIndex(
    (message) => message.id === compaction.lastCompactedMessageId,
  );
  if (cutIndex === -1) return messages;
  return [summaryMessage(compaction), ...messages.slice(cutIndex + 1)];
}

/** The text of the leading user message that stands in for a summary. */
export function compactionSummaryText(summary: string): string {
  return `${SUMMARY_PREAMBLE}\n\n<conversation_summary>\n${summary}\n</conversation_summary>`;
}

export function isCompactionSummaryText(text: string): boolean {
  return text.startsWith(SUMMARY_PREAMBLE);
}

export function isCompactionSummaryMessage(message: Message): boolean {
  const first = message.content.at(0);
  return (
    message instanceof UserMessage &&
    first instanceof TextMessageContent &&
    isCompactionSummaryText(first.text)
  );
}

function summaryMessage(compaction: ThreadCompaction): UserMessage {
  return new UserMessage({
    id: compaction.id,
    threadId: compaction.threadId,
    createdAt: compaction.createdAt,
    content: [
      new TextMessageContent(compactionSummaryText(compaction.summary)),
    ],
  });
}
