import type Anthropic from '@anthropic-ai/sdk';

import type {
  ImageContent,
  Message,
  MessageContent,
  ToolChoice,
  ToolResultContent,
  ToolSchema,
  ToolNameCodec,
} from '@ayunis/inference';

import { normalizeSchemaForAnthropic } from './normalize-schema';

type AnthropicToolChoice =
  | Anthropic.Messages.ToolChoiceAuto
  | Anthropic.Messages.ToolChoiceAny
  | Anthropic.Messages.ToolChoiceTool;

export const convertTool = (
  tool: ToolSchema,
  codec: ToolNameCodec,
): Anthropic.Tool => ({
  name: codec.encode(tool.name),
  description: tool.description,
  input_schema: normalizeSchemaForAnthropic(tool.parameters),
});

export const convertToolChoice = (
  toolChoice: ToolChoice,
  codec: ToolNameCodec,
): AnthropicToolChoice => {
  if (toolChoice === 'auto') {
    return { type: 'auto' };
  }
  if (toolChoice === 'required') {
    return { type: 'any' };
  }
  return { type: 'tool', name: codec.encode(toolChoice.tool) };
};

/**
 * Converts runtime messages to Anthropic params. Consecutive non-assistant
 * messages (user input, tool results) are merged into a single user turn —
 * Anthropic requires alternating user/assistant roles.
 */
export const convertMessages = (
  messages: readonly Message[],
  codec: ToolNameCodec,
): Anthropic.MessageParam[] => {
  const converted: Anthropic.MessageParam[] = [];
  for (const message of messages) {
    const next = convertMessage(message, codec);
    // A message can convert to nothing (e.g. an assistant turn whose only
    // content was unsigned thinking) — Anthropic rejects empty content.
    if (asBlocks(next.content).length === 0) {
      continue;
    }
    const last = converted.at(-1);
    if (last?.role === 'user' && next.role === 'user') {
      last.content = [...asBlocks(last.content), ...asBlocks(next.content)];
    } else {
      converted.push(next);
    }
  }
  // Anthropic rejects an empty messages array. If a non-empty history reduced
  // to nothing (every turn dropped as empty content), surface a clear error
  // rather than letting the API fail with an opaque 400.
  if (converted.length === 0 && messages.length > 0) {
    throw new Error(
      'Cannot build an Anthropic request: all messages converted to empty content',
    );
  }
  return converted;
};

const asBlocks = (
  content: Anthropic.MessageParam['content'],
): Anthropic.ContentBlockParam[] =>
  typeof content === 'string' ? [{ type: 'text', text: content }] : content;

const convertMessage = (
  message: Message,
  codec: ToolNameCodec,
): Anthropic.MessageParam => {
  if (message.role === 'assistant') {
    return {
      role: 'assistant',
      content: message.content
        .map((content) => convertAssistantContent(content, codec))
        .filter((block): block is NonNullable<typeof block> => block !== null),
    };
  }
  return { role: 'user', content: message.content.map(convertUserContent) };
};

const convertAssistantContent = (
  content: MessageContent,
  codec: ToolNameCodec,
): Anthropic.ContentBlockParam | null => {
  switch (content.type) {
    case 'thinking':
      // Thinking blocks without a signature cannot be replayed to Anthropic.
      if (!content.signature) {
        return null;
      }
      return {
        type: 'thinking',
        thinking: content.thinking,
        signature: content.signature,
      };
    case 'text':
      return { type: 'text', text: content.text };
    case 'tool_use':
      return {
        type: 'tool_use',
        id: content.id,
        name: codec.encode(content.name),
        input: content.input,
      };
    case 'tool_result':
    case 'image':
      return null;
  }
};

const convertUserContent = (
  content: MessageContent,
): Anthropic.ContentBlockParam => {
  switch (content.type) {
    case 'tool_result':
      return {
        type: 'tool_result',
        tool_use_id: content.toolCallId,
        content: convertToolResultContent(content),
        ...(content.isError ? { is_error: true } : {}),
      };
    case 'image':
      return convertImage(content);
    case 'text':
    case 'thinking':
    case 'tool_use':
      return {
        type: 'text',
        text: content.type === 'text' ? content.text : '',
      };
  }
};

// The wire field is a string or a block list, so the return type is
// necessarily mixed. Anthropic rejects empty text blocks, so a result without
// text sends only its images.
/* eslint-disable sonarjs/function-return-type */
const convertToolResultContent = (
  content: ToolResultContent,
): Anthropic.ToolResultBlockParam['content'] => {
  if (!content.images?.length) {
    return content.result;
  }
  return [
    ...(content.result
      ? [{ type: 'text' as const, text: content.result }]
      : []),
    ...content.images.map(convertImage),
  ];
};
/* eslint-enable sonarjs/function-return-type */

const convertImage = (image: ImageContent): Anthropic.ImageBlockParam => ({
  type: 'image',
  source: {
    type: 'base64',
    media_type: image.mediaType as Anthropic.Base64ImageSource['media_type'],
    data: image.data,
  },
});
