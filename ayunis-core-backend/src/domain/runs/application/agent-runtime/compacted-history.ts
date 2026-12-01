import type { Message } from 'src/domain/messages/domain/message.entity';
import { TextMessageContent } from 'src/domain/messages/domain/message-contents/text-message-content.entity';
import { UserMessage } from 'src/domain/messages/domain/messages/user-message.entity';
import type { ThreadCompaction } from 'src/domain/threads/domain/thread-compaction.entity';
import type { Thread } from 'src/domain/threads/domain/thread.entity';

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

function summaryMessage(compaction: ThreadCompaction): UserMessage {
  return new UserMessage({
    id: compaction.id,
    threadId: compaction.threadId,
    createdAt: compaction.createdAt,
    content: [
      new TextMessageContent(
        'The earlier part of this conversation was summarized to fit the ' +
          'context window. The summary replaces those messages:\n\n' +
          `<conversation_summary>\n${compaction.summary}\n</conversation_summary>`,
      ),
    ],
  });
}
