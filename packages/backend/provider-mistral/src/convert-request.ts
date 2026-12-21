import type {
  ChatCompletionStreamRequestMessage,
  ChatCompletionStreamRequestTool,
  ChatCompletionStreamRequestToolChoice,
  ContentChunk,
  ToolCall,
} from '@mistralai/mistralai/models/components';

import type {
  ImageContent,
  Message,
  MessageContent,
  ToolChoice,
  ToolResultContent,
  ToolSchema,
  ToolNameCodec,
} from '@ayunis/inference';

import { normalizeSchemaForMistral } from './normalize-schema';

export const convertTool = (
  tool: ToolSchema,
  codec: ToolNameCodec,
): Extract<ChatCompletionStreamRequestTool, { type: 'function' }> => ({
  type: 'function',
  function: {
    name: codec.encode(tool.name),
    description: tool.description,
    parameters: normalizeSchemaForMistral(tool.parameters),
  },
});

// Mistral's tool_choice is a string ('auto'/'required') or a named-tool object,
// so this function's return type is necessarily mixed.
/* eslint-disable sonarjs/function-return-type */
export const convertToolChoice = (
  toolChoice: ToolChoice,
  codec: ToolNameCodec,
): ChatCompletionStreamRequestToolChoice => {
  if (toolChoice === 'auto') {
    return 'auto';
  }
  if (toolChoice === 'required') {
    return 'required';
  }
  return {
    type: 'function',
    function: { name: codec.encode(toolChoice.tool) },
  };
};
/* eslint-enable sonarjs/function-return-type */

/**
 * Converts the runtime request to Mistral chat messages. `instructions`
 * becomes a leading system message; in-thread `system` messages map to their
 * own system message; assistant tool calls map to `toolCalls`; each runtime
 * tool_result becomes its own `tool` message. Thinking content is dropped —
 * Mistral's chat API has no replay slot for it.
 */
export const convertMessages = (
  instructions: string,
  messages: readonly Message[],
  codec: ToolNameCodec,
): ChatCompletionStreamRequestMessage[] => {
  const converted: ChatCompletionStreamRequestMessage[] = [];
  if (instructions) {
    converted.push({ role: 'system', content: instructions });
  }
  for (const message of messages) {
    if (message.role === 'assistant') {
      const assistant = convertAssistant(message.content, codec);
      // Skip assistant turns with neither text nor tool calls (e.g. a
      // thinking-only turn, since thinking is dropped) — an assistant message
      // with no content and no tool calls carries nothing.
      if (assistant.content !== undefined || assistant.toolCalls) {
        converted.push(assistant);
      }
    } else if (message.role === 'tool_result') {
      converted.push(...convertToolResults(message.content));
    } else if (message.role === 'system') {
      converted.push({ role: 'system', content: joinText(message.content) });
    } else {
      converted.push(convertUser(message.content));
    }
  }
  return converted;
};

/**
 * A user turn is a plain string when it is text-only, or an array of content
 * chunks (text + image_url) when it carries images. Images arrive already
 * resolved; they are emitted as base64 data URIs.
 */
const convertUser = (
  content: readonly MessageContent[],
): Extract<ChatCompletionStreamRequestMessage, { role: 'user' }> => {
  const hasImage = content.some((c) => c.type === 'image');
  if (!hasImage) {
    return { role: 'user', content: joinText(content) };
  }
  // Preserve the original order of text and image parts rather than hoisting
  // all text ahead of all images.
  const parts: ContentChunk[] = [];
  for (const c of content) {
    if (c.type === 'text') {
      if (c.text) {
        parts.push({ type: 'text', text: c.text });
      }
    } else if (c.type === 'image') {
      parts.push(convertImage(c));
    }
  }
  return { role: 'user', content: parts };
};

const convertAssistant = (
  content: readonly MessageContent[],
  codec: ToolNameCodec,
): Extract<ChatCompletionStreamRequestMessage, { role: 'assistant' }> => {
  const toolCalls = content
    .filter((c): c is Extract<MessageContent, { type: 'tool_use' }> => {
      return c.type === 'tool_use';
    })
    .map((c): ToolCall => ({
      id: c.id,
      type: 'function',
      function: {
        name: codec.encode(c.name),
        arguments: JSON.stringify(c.input),
      },
    }));
  const text = joinText(content);
  const message: Extract<
    ChatCompletionStreamRequestMessage,
    { role: 'assistant' }
  > = {
    role: 'assistant',
    content: text || undefined,
  };
  if (toolCalls.length > 0) {
    message.toolCalls = toolCalls;
  }
  return message;
};

const convertToolResults = (
  content: readonly MessageContent[],
): ChatCompletionStreamRequestMessage[] =>
  content
    .filter((c): c is Extract<MessageContent, { type: 'tool_result' }> => {
      return c.type === 'tool_result';
    })
    .map((c) => ({
      role: 'tool',
      toolCallId: c.toolCallId,
      content: convertToolResultContent(c),
    }));

// The wire field is a string or a chunk list, so the return type is
// necessarily mixed.
/* eslint-disable sonarjs/function-return-type */
const convertToolResultContent = (
  content: ToolResultContent,
): string | ContentChunk[] => {
  // Mistral tool messages have no structured error field, so fold the
  // runtime's isError flag into the content the model sees.
  const text = content.isError ? `Error: ${content.result}` : content.result;
  if (!content.images?.length) return text;
  return [
    ...(text ? [{ type: 'text' as const, text }] : []),
    ...content.images.map(convertImage),
  ];
};
/* eslint-enable sonarjs/function-return-type */

const convertImage = (image: ImageContent): ContentChunk => ({
  type: 'image_url',
  imageUrl: { url: `data:${image.mediaType};base64,${image.data}` },
});

const joinText = (content: readonly MessageContent[]): string =>
  content
    .filter((c): c is Extract<MessageContent, { type: 'text' }> => {
      return c.type === 'text';
    })
    .map((c) => c.text)
    .join('');
