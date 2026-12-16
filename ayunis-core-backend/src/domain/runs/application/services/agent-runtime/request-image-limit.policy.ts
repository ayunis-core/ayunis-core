import {
  AgentRuntimeError,
  type Message,
  type MessageContent,
} from '@ayunis/agent-runtime';

/**
 * Keeps the newest images within the provider's per-request ceiling, counting
 * the images of tool results too. Older images give way to a text note beside
 * their reference label (or in their tool result), so the model knows they
 * exist without receiving them. The latest user message is never trimmed:
 * dropping images the user just sent would silently ignore input, so tool
 * results after it give way first.
 */
export function capRequestImages(
  messages: readonly Message[],
  maxImages: number | undefined,
): readonly Message[] {
  if (maxImages === undefined) return messages;
  const latestUserMessage = messages.findLast((m) => m.role === 'user');
  if (latestUserMessage && countImages(latestUserMessage) > maxImages) {
    throw new AgentRuntimeError(
      'IMAGE_LIMIT_EXCEEDED',
      `The latest message has more images than the model accepts per request (${maxImages})`,
      { details: { maxImages } },
    );
  }
  let imagesToOmit =
    messages.reduce((total, m) => total + countImages(m), 0) - maxImages;
  if (imagesToOmit <= 0) return messages;
  const note = `[image omitted: the model accepts at most ${maxImages} images per request]`;
  const omitOldest = (content: MessageContent): MessageContent => {
    if (imagesToOmit === 0) return content;
    if (content.type === 'image') {
      imagesToOmit--;
      return { type: 'text', text: note };
    }
    if (content.type === 'tool_result' && content.images?.length) {
      const omitted = Math.min(imagesToOmit, content.images.length);
      imagesToOmit -= omitted;
      return {
        ...content,
        result: `${content.result}\n${Array(omitted).fill(note).join('\n')}`,
        images: content.images.slice(omitted),
      };
    }
    return content;
  };
  return messages.map((message) =>
    message === latestUserMessage
      ? message
      : { ...message, content: message.content.map(omitOldest) },
  );
}

function countImages(message: Message): number {
  return message.content.reduce(
    (total, content) =>
      total +
      (content.type === 'image' ? 1 : 0) +
      (content.type === 'tool_result' ? (content.images?.length ?? 0) : 0),
    0,
  );
}
