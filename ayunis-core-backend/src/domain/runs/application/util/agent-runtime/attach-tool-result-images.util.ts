import type { Message } from '@ayunis/inference';
import type { ToolResultImages } from 'src/domain/runs/application/models/tool-result-images.model';

export function attachToolResultImages(
  messages: Message[],
  attachment: ToolResultImages | null | undefined,
): Message[] {
  if (!attachment) return messages;
  return messages.map((message) =>
    message.role !== 'tool_result'
      ? message
      : {
          ...message,
          content: message.content.map((content) =>
            content.type === 'tool_result' &&
            content.toolCallId === attachment.toolCallId
              ? { ...content, images: attachment.images }
              : content,
          ),
        },
  );
}
