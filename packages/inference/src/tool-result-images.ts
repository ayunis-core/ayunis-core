import type {
  ImageContent,
  MessageContent,
  ToolResultContent,
} from './message';

export interface ToolResultImages {
  readonly label: string;
  readonly images: readonly ImageContent[];
}

/**
 * The images of a tool_result message's results, each with a label naming its
 * call, for providers that send them in a user turn after the tool results:
 * outside the result, the model can only tie an image to its call by the label.
 */
export const collectToolResultImages = (
  content: readonly MessageContent[],
): ToolResultImages[] =>
  content
    .filter(
      (item): item is ToolResultContent & { images: readonly ImageContent[] } =>
        item.type === 'tool_result' && (item.images?.length ?? 0) > 0,
    )
    .map((item) => ({
      label: `Images returned by the ${item.toolName} tool call ${item.toolCallId}:`,
      images: item.images,
    }));
