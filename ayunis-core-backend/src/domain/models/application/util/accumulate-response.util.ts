import type {
  FinishReason,
  ProviderChunk,
  ProviderMetadata,
  TextContent,
  ThinkingContent,
  ToolCallDelta,
  ToolUseContent,
  Usage,
} from '@ayunis/inference';
import {
  sanitizeObject,
  sanitizeUnicodeEscapes,
} from 'src/common/util/unicode-sanitizer';
import { InferenceResponse } from 'src/domain/models/application/models/inference-response.model';
import { InferenceTokenLimitError } from 'src/domain/models/application/models.errors';

interface ToolCallAccumulator {
  id: string;
  name: string;
  args: string;
  providerMetadata: ProviderMetadata;
}

type ResponseContent = TextContent | ToolUseContent | ThinkingContent;

interface ResponseMeta {
  inputTokens?: number;
  outputTokens?: number;
  totalTokens?: number;
}

/**
 * Drives a `@ayunis` ModelProvider stream to completion and folds the deltas
 * into a single non-streaming `InferenceResponse`. Needed because the provider
 * packages are streaming-only, while `GetInferenceUseCase` callers (e.g. title
 * generation) are request/response.
 */
export async function accumulateResponse(
  stream: AsyncIterable<ProviderChunk>,
): Promise<InferenceResponse> {
  return new StreamResponseAccumulator().consume(stream);
}

class StreamResponseAccumulator {
  private text = '';
  private textProviderMetadata: ProviderMetadata = null;
  private thinking = '';
  private thinkingId: string | null = null;
  private thinkingSignature: string | null = null;
  private readonly toolCalls = new Map<number, ToolCallAccumulator>();
  private inputTokens?: number;
  private outputTokens?: number;
  private cacheReadInputTokens?: number;
  private cacheWriteInputTokens?: number;
  private finishReason: FinishReason = null;

  async consume(
    stream: AsyncIterable<ProviderChunk>,
  ): Promise<InferenceResponse> {
    for await (const chunk of stream) {
      this.apply(chunk);
    }
    return this.build();
  }

  private apply(chunk: ProviderChunk): void {
    if (chunk.textDelta) this.text += chunk.textDelta;
    if (chunk.textProviderMetadata)
      this.textProviderMetadata = chunk.textProviderMetadata;
    if (chunk.thinkingDelta) this.thinking += chunk.thinkingDelta;
    if (chunk.thinkingId) this.thinkingId = chunk.thinkingId;
    if (chunk.thinkingSignature)
      this.thinkingSignature = chunk.thinkingSignature;
    if (chunk.finishReason) this.finishReason = chunk.finishReason;
    this.applyToolDeltas(chunk.toolCallDeltas);
    this.applyUsage(chunk.usage);
  }

  private applyToolDeltas(deltas: ToolCallDelta[] | undefined): void {
    for (const delta of deltas ?? []) {
      const call = this.getOrCreateCall(delta.index);
      if (delta.id) call.id = delta.id;
      if (delta.name) call.name = delta.name;
      if (delta.argumentsDelta) call.args += delta.argumentsDelta;
      if (delta.providerMetadata)
        call.providerMetadata = delta.providerMetadata;
    }
  }

  private getOrCreateCall(index: number): ToolCallAccumulator {
    const existing = this.toolCalls.get(index);
    if (existing) return existing;
    const created: ToolCallAccumulator = {
      id: '',
      name: '',
      args: '',
      providerMetadata: null,
    };
    this.toolCalls.set(index, created);
    return created;
  }

  private applyUsage(usage: Usage | undefined): void {
    if (!usage) return;
    if (usage.inputTokens !== undefined) this.inputTokens = usage.inputTokens;
    if (usage.outputTokens !== undefined)
      this.outputTokens = usage.outputTokens;
    if (usage.cacheReadInputTokens !== undefined)
      this.cacheReadInputTokens = usage.cacheReadInputTokens;
    if (usage.cacheWriteInputTokens !== undefined)
      this.cacheWriteInputTokens = usage.cacheWriteInputTokens;
  }

  private build(): InferenceResponse {
    if (this.finishReason === 'length' && this.toolCalls.size > 0) {
      throw new InferenceTokenLimitError({
        toolNames: [...this.toolCalls.values()].map((call) => call.name),
      });
    }
    // Callers persist or return this content, so it must survive strict
    // JSON consumers (no lone surrogates or broken \u escapes).
    const content: ResponseContent[] = [];
    if (this.thinking) {
      content.push({
        type: 'thinking',
        thinking: sanitizeUnicodeEscapes(this.thinking),
        id: this.thinkingId,
        signature: this.thinkingSignature,
      });
    }
    if (this.text) {
      content.push({
        type: 'text',
        text: sanitizeUnicodeEscapes(this.text),
        providerMetadata: this.textProviderMetadata,
      });
    }
    // Map preserves insertion order, which matches the tool-call index order
    // in which deltas stream in.
    for (const call of this.toolCalls.values()) {
      content.push({
        type: 'tool_use',
        id: call.id,
        name: call.name,
        input: sanitizeObject(parseArgs(call.args)),
        providerMetadata: call.providerMetadata,
      });
    }
    return new InferenceResponse(content, this.buildMeta(), this.finishReason);
  }

  private buildMeta(): ResponseMeta {
    const { outputTokens } = this;
    const cacheReadInputTokens = this.cacheReadInputTokens ?? 0;
    const cacheWriteInputTokens = this.cacheWriteInputTokens ?? 0;
    // Cached prompt tokens are billed as ordinary input: the provider's
    // inputTokens excludes tokens covered by the prompt cache (Anthropic,
    // Bedrock), so the full prompt is the sum of all three fields. Cache
    // activity can be reported without an uncached remainder, so treat a
    // missing inputTokens as zero whenever any input field is present.
    const inputTokens =
      this.inputTokens !== undefined ||
      cacheReadInputTokens ||
      cacheWriteInputTokens
        ? (this.inputTokens ?? 0) + cacheReadInputTokens + cacheWriteInputTokens
        : undefined;
    const totalTokens =
      inputTokens !== undefined && outputTokens !== undefined
        ? inputTokens + outputTokens
        : undefined;
    return { inputTokens, outputTokens, totalTokens };
  }
}

function parseArgs(args: string): Record<string, unknown> {
  if (!args) return {};
  try {
    return JSON.parse(args) as Record<string, unknown>;
  } catch {
    return {};
  }
}
