import type {
  ProviderChunk,
  TextContent,
  ToolUseContent,
} from '@ayunis/inference';
import { accumulateResponse } from './accumulate-response.helper';
import { InferenceTokenLimitError } from 'src/domain/models/application/models.errors';

async function* stream(chunks: ProviderChunk[]): AsyncIterable<ProviderChunk> {
  for (const chunk of chunks) yield chunk;
}

describe('accumulateResponse', () => {
  it('concatenates text deltas into a single text content', async () => {
    const response = await accumulateResponse(
      stream([{ textDelta: 'Hel' }, { textDelta: 'lo' }]),
    );
    expect(response.content).toHaveLength(1);
    expect(response.content[0]).toEqual({
      type: 'text',
      text: 'Hello',
      providerMetadata: null,
    });
  });

  it('accumulates a tool call across deltas and parses its arguments', async () => {
    const response = await accumulateResponse(
      stream([
        { toolCallDeltas: [{ index: 0, id: 'c1', name: 'get_weather' }] },
        { toolCallDeltas: [{ index: 0, argumentsDelta: '{"city":' }] },
        { toolCallDeltas: [{ index: 0, argumentsDelta: '"berlin"}' }] },
      ]),
    );
    expect(response.content[0]).toEqual({
      type: 'tool_use',
      id: 'c1',
      name: 'get_weather',
      input: { city: 'berlin' },
      providerMetadata: null,
    });
  });

  it('orders content as thinking, text, then tool calls', async () => {
    const response = await accumulateResponse(
      stream([
        { thinkingDelta: 'hmm', thinkingSignature: 'sig' },
        { textDelta: 'answer' },
        {
          toolCallDeltas: [
            { index: 0, id: 'c1', name: 't', argumentsDelta: '{}' },
          ],
        },
      ]),
    );
    expect(response.content.map((content) => content.type)).toEqual([
      'thinking',
      'text',
      'tool_use',
    ]);
  });

  it('falls back to empty params on invalid JSON arguments', async () => {
    const response = await accumulateResponse(
      stream([
        {
          toolCallDeltas: [
            { index: 0, id: 'c1', name: 't', argumentsDelta: 'not json' },
          ],
        },
      ]),
    );
    expect((response.content[0] as ToolUseContent).input).toEqual({});
  });

  it('returns partial text with the length finish reason when the token limit is reached', async () => {
    const response = await accumulateResponse(
      stream([{ textDelta: 'partial answer' }, { finishReason: 'length' }]),
    );

    expect(response).toMatchObject({ finishReason: 'length' });
    expect((response.content[0] as TextContent).text).toBe('partial answer');
  });

  it('rejects a tool call interrupted by the token limit', async () => {
    await expect(
      accumulateResponse(
        stream([
          {
            toolCallDeltas: [
              {
                index: 0,
                id: 'call-1',
                name: 'get_weather',
                argumentsDelta: '{"city":"Ber',
              },
            ],
          },
          { finishReason: 'length' },
        ]),
      ),
    ).rejects.toBeInstanceOf(InferenceTokenLimitError);
  });

  it('does not throw for normal stop/tool_calls finish reasons', async () => {
    await expect(
      accumulateResponse(
        stream([{ textDelta: 'done' }, { finishReason: 'stop' }]),
      ),
    ).resolves.toBeDefined();
    await expect(
      accumulateResponse(
        stream([
          { toolCallDeltas: [{ index: 0, id: 'c1', name: 't' }] },
          { finishReason: 'tool_calls' },
        ]),
      ),
    ).resolves.toBeDefined();
  });

  it('captures usage as response meta', async () => {
    const response = await accumulateResponse(
      stream([
        { textDelta: 'x' },
        { usage: { inputTokens: 7, outputTokens: 3 } },
      ]),
    );
    expect(response.meta).toEqual({
      inputTokens: 7,
      outputTokens: 3,
      totalTokens: 10,
    });
  });

  it('bills cached prompt tokens as input tokens in response meta', async () => {
    // Anthropic's input_tokens excludes prompt-cache reads/writes; billing
    // counts the full prompt as input (Option A).
    const response = await accumulateResponse(
      stream([
        { textDelta: 'x' },
        {
          usage: {
            inputTokens: 3,
            cacheWriteInputTokens: 90,
            cacheReadInputTokens: 900,
            outputTokens: 7,
          },
        },
      ]),
    );
    expect(response.meta).toEqual({
      inputTokens: 993,
      outputTokens: 7,
      totalTokens: 1000,
    });
  });

  it('takes last-wins usage when providers emit cumulative usage per chunk', async () => {
    const response = await accumulateResponse(
      stream([
        { textDelta: 'a', usage: { inputTokens: 10, outputTokens: 1 } },
        { textDelta: 'b', usage: { inputTokens: 10, outputTokens: 2 } },
        { textDelta: 'c', usage: { inputTokens: 10, outputTokens: 5 } },
      ]),
    );
    expect(response.meta).toEqual({
      inputTokens: 10,
      outputTokens: 5,
      totalTokens: 15,
    });
  });

  it('makes text, thinking and tool input safe for strict JSON consumers', async () => {
    const response = await accumulateResponse(
      stream([
        { thinkingDelta: 'step \uD83D' },
        { textDelta: 'Titel \uD83D' },
        {
          toolCallDeltas: [
            {
              index: 0,
              id: 'c1',
              name: 't',
              argumentsDelta: '{"query":"Haushalt \\uD83D"}',
            },
          ],
        },
      ]),
    );

    expect(response.content).toMatchObject([
      { type: 'thinking', thinking: 'step \uFFFD' },
      { type: 'text', text: 'Titel \uFFFD' },
      { type: 'tool_use', input: { query: 'Haushalt \uFFFD' } },
    ]);
  });

  it('preserves text providerMetadata (e.g. Gemini thoughtSignature)', async () => {
    const response = await accumulateResponse(
      stream([
        {
          textDelta: 'answer',
          textProviderMetadata: { gemini: { thoughtSignature: 'sig-1' } },
        },
      ]),
    );
    expect((response.content[0] as TextContent).providerMetadata).toEqual({
      gemini: { thoughtSignature: 'sig-1' },
    });
  });

  it('preserves tool-call providerMetadata', async () => {
    const response = await accumulateResponse(
      stream([
        {
          toolCallDeltas: [
            {
              index: 0,
              id: 'c1',
              name: 't',
              argumentsDelta: '{}',
              providerMetadata: { gemini: { thoughtSignature: 'sig-2' } },
            },
          ],
        },
      ]),
    );
    expect((response.content[0] as ToolUseContent).providerMetadata).toEqual({
      gemini: { thoughtSignature: 'sig-2' },
    });
  });
});
