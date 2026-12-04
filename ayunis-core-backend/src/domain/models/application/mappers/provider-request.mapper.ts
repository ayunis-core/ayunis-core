import type {
  JsonSchema,
  Message,
  MessageContent,
  ProviderRequest,
  ToolChoice,
  ToolSchema as InferenceToolSchema,
} from '@ayunis/inference';
import {
  sanitizeObject,
  sanitizeUnicodeEscapes,
} from 'src/common/util/unicode-sanitizer';
import { ModelToolChoice } from 'src/domain/models/domain/value-objects/model-tool-choice.enum';
import type { ToolSchema } from 'src/domain/models/domain/value-objects/tool-schema';

export interface ProviderRequestInput {
  messages: Message[];
  systemPrompt?: string;
  tools: ToolSchema[];
  toolChoice?: ModelToolChoice;
}

/**
 * Builds the provider-agnostic `ProviderRequest` consumed by the `@ayunis`
 * provider packages from the backend's inference input. Provider wire-format
 * (tool schema normalization, strict mode, …) is handled inside the provider
 * packages, so this mapper stays provider-agnostic.
 */
export function toProviderRequest(
  input: ProviderRequestInput,
): ProviderRequest {
  return {
    instructions: input.systemPrompt ?? '',
    messages: input.messages.map(toWellFormedMessage),
    tools: input.tools.map(toInferenceToolSchema),
    ...(input.toolChoice !== undefined && input.tools.length > 0
      ? { toolChoice: toInferenceToolChoice(input.toolChoice) }
      : {}),
  };
}

// Strict JSON decoders at the providers reject lone surrogates and broken
// \u escapes, which pasted or model-generated text can contain.
function toWellFormedMessage(message: Message): Message {
  return { ...message, content: message.content.map(toWellFormedContent) };
}

function toWellFormedContent(content: MessageContent): MessageContent {
  switch (content.type) {
    case 'text':
      return { ...content, text: sanitizeUnicodeEscapes(content.text) };
    case 'thinking':
      return { ...content, thinking: sanitizeUnicodeEscapes(content.thinking) };
    case 'tool_use':
      return { ...content, input: sanitizeObject(content.input) };
    case 'tool_result':
      return { ...content, result: sanitizeUnicodeEscapes(content.result) };
    case 'image':
      return content;
  }
}

function toInferenceToolSchema(tool: ToolSchema): InferenceToolSchema {
  return {
    name: tool.name,
    description: tool.description,
    parameters: tool.parameters as unknown as JsonSchema,
  };
}

// eslint-disable-next-line sonarjs/function-return-type -- ToolChoice is intentionally a string | object union
function toInferenceToolChoice(toolChoice: ModelToolChoice): ToolChoice {
  switch (toolChoice) {
    case ModelToolChoice.AUTO:
      return 'auto';
    case ModelToolChoice.REQUIRED:
      return 'required';
    default:
      // A value outside the enum is a specific tool name: the OpenAI-compat
      // surface forwards `tool_choice.function.name` as the toolChoice string
      // (see openai-request.mapper.ts `toModelToolChoice`).
      return { tool: toolChoice };
  }
}
