import {
  AgentRuntimeError,
  type Message,
  type MessageContent,
} from '@ayunis/agent-runtime';

/**
 * Keeps the newest images within the provider's per-request ceiling. Older
 * images give way to a text note beside their reference label, so the model
 * knows they exist without receiving them. The latest user message is never
 * trimmed: dropping images the user just sent would silently ignore input.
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
  const omitOldest = (content: MessageContent): MessageContent => {
    if (content.type !== 'image' || imagesToOmit === 0) return content;
    imagesToOmit--;
    return {
      type: 'text',
      text: `[image omitted: the model accepts at most ${maxImages} images per request]`,
    };
  };
  return messages.map((message) => ({
    ...message,
    content: message.content.map(omitOldest),
  }));
}

function countImages(message: Message): number {
  return message.content.filter((c) => c.type === 'image').length;
}
