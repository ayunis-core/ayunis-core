import { describe, expect, it, vi } from 'vitest';

import type { ProviderChunk, ProviderRequest } from '@ayunis/inference';

import { azure, openai } from './openai-provider';

const { chatCreateMock, responsesCreateMock } = vi.hoisted(() => ({
  chatCreateMock: vi.fn(),
  responsesCreateMock: vi.fn(),
}));

vi.mock('openai', () => {
  class FakeOpenAI {
    chat = { completions: { create: chatCreateMock } };
    responses = { create: responsesCreateMock };
  }
  return { default: FakeOpenAI, OpenAI: FakeOpenAI, AzureOpenAI: FakeOpenAI };
});

/**
 * Builds a fake OpenAI stream that records how many chunks the consumer
 * pulled, so a test can assert the loop stopped early instead of draining.
 */
function fakeStream(chunks: unknown[], onPull: () => void) {
  let i = 0;
  return {
    [Symbol.asyncIterator]() {
      return {
        next() {
          onPull();
          if (i >= chunks.length) {
            return Promise.resolve({ done: true, value: undefined });
          }
          return Promise.resolve({ done: false, value: chunks[i++] });
        },
        return() {
          return Promise.resolve({ done: true, value: undefined });
        },
      };
    },
  };
}

function makeRequest(): ProviderRequest {
  return { instructions: '', messages: [], tools: [] };
}

describe('openai', () => {
  it('names the provider openai:<model> and exposes a stream function', () => {
    const provider = openai({ apiKey: 'sk-test', model: 'gpt-4.1' });
    expect(provider.name).toBe('openai:gpt-4.1');
    expect(typeof provider.stream).toBe('function');
  });

  it('accepts a custom baseUrl (OpenAI-compatible endpoint)', () => {
    const provider = openai({
      apiKey: 'sk-test',
      model: 'llama-3.3-70b',
      baseUrl: 'https://api.scaleway.ai/v1',
    });
    expect(provider.name).toBe('openai:llama-3.3-70b');
  });
});

describe('azure', () => {
  it('names the provider azure:<deployment> and exposes a stream function', () => {
    const provider = azure({
      apiKey: 'azure-test',
      endpoint: 'https://my-resource.openai.azure.com',
      model: 'gpt-4o-deployment',
    });
    expect(provider.name).toBe('azure:gpt-4o-deployment');
    expect(typeof provider.stream).toBe('function');
  });

  it('uses stateless Responses streaming with tools and reasoning', async () => {
    responsesCreateMock.mockReturnValue(
      fakeStream(
        [
          { type: 'response.output_text.delta', delta: 'I will search.' },
          {
            type: 'response.completed',
            response: {
              output: [{ type: 'message' }],
              usage: { input_tokens: 17, output_tokens: 4 },
            },
          },
        ],
        () => {},
      ),
    );
    const provider = azure({
      apiKey: 'azure-test',
      endpoint: 'https://my-resource.openai.azure.com',
      model: 'gpt-6-astra',
      reasoningEffort: 'low',
    });
    const request: ProviderRequest = {
      instructions: 'Use official municipal sources.',
      messages: [
        {
          role: 'user',
          content: [{ type: 'text', text: 'Find the retention policy.' }],
        },
      ],
      tools: [
        {
          name: 'search',
          description: 'Search municipal documents',
          parameters: { type: 'object', properties: {} },
        },
      ],
      toolChoice: 'auto',
    };

    const out: ProviderChunk[] = [];
    for await (const chunk of provider.stream(request)) out.push(chunk);

    expect(responsesCreateMock).toHaveBeenCalledWith(
      {
        model: 'gpt-6-astra',
        instructions: 'Use official municipal sources.',
        input: [{ role: 'user', content: 'Find the retention policy.' }],
        tools: [
          {
            type: 'function',
            name: 'search',
            description: 'Search municipal documents',
            parameters: {
              type: 'object',
              properties: {},
              additionalProperties: false,
              required: [],
            },
            strict: true,
          },
        ],
        tool_choice: 'auto',
        reasoning: { effort: 'low' },
        include: ['reasoning.encrypted_content'],
        store: false,
        prompt_cache_options: { mode: 'explicit' },
        stream: true,
      },
      undefined,
    );
    expect(chatCreateMock).not.toHaveBeenCalled();
    expect(out).toEqual([
      { textDelta: 'I will search.' },
      {
        finishReason: 'stop',
        usage: { inputTokens: 17, outputTokens: 4 },
      },
    ]);
  });

  it('requests reasoning summaries when configured', async () => {
    responsesCreateMock.mockReturnValue(
      fakeStream(
        [
          {
            type: 'response.completed',
            response: { output: [], usage: undefined },
          },
        ],
        () => {},
      ),
    );
    const provider = azure({
      apiKey: 'azure-test',
      endpoint: 'https://my-resource.openai.azure.com',
      model: 'gpt-5.4',
      reasoningEffort: 'low',
      reasoningSummary: 'auto',
    });

    const out: ProviderChunk[] = [];
    for await (const chunk of provider.stream(makeRequest())) out.push(chunk);

    expect(out).toEqual([{ finishReason: 'stop' }]);
    expect(responsesCreateMock).toHaveBeenCalledWith(
      expect.objectContaining({
        reasoning: { effort: 'low', summary: 'auto' },
        include: ['reasoning.encrypted_content'],
      }),
      undefined,
    );
  });

  it('omits tool and reasoning options when they are unused', async () => {
    responsesCreateMock.mockReturnValue(
      fakeStream(
        [
          {
            type: 'response.completed',
            response: { output: [], usage: undefined },
          },
        ],
        () => {},
      ),
    );
    const provider = azure({
      apiKey: 'azure-test',
      endpoint: 'https://my-resource.openai.azure.com',
      model: 'gpt-5.4',
    });

    const out: ProviderChunk[] = [];
    for await (const chunk of provider.stream(makeRequest())) out.push(chunk);

    expect(out).toEqual([{ finishReason: 'stop' }]);
    expect(responsesCreateMock).toHaveBeenCalledWith(
      {
        model: 'gpt-5.4',
        instructions: '',
        input: [],
        store: false,
        prompt_cache_options: { mode: 'explicit' },
        stream: true,
      },
      undefined,
    );
  });
});

describe('streamChat', () => {
  it('stops reading after finish_reason + usage and never consumes the trailing terminator', async () => {
    const content = {
      choices: [{ index: 0, delta: { content: 'hi' }, finish_reason: null }],
    };
    const finish = {
      choices: [{ index: 0, delta: {}, finish_reason: 'stop' }],
    };
    const usage = {
      choices: [],
      usage: { prompt_tokens: 10, completion_tokens: 5 },
    };
    // A trailing chunk that, if consumed, would leak into the output. It must
    // never be read — the loop should exit after the usage chunk above.
    const leak = {
      choices: [{ index: 0, delta: { content: 'LEAK' }, finish_reason: null }],
    };

    let pulls = 0;
    chatCreateMock.mockReturnValue(
      fakeStream([content, finish, usage, leak], () => {
        pulls++;
      }),
    );

    const provider = openai({ apiKey: 'sk-test', model: 'gpt-5' });
    const out: ProviderChunk[] = [];
    for await (const chunk of provider.stream(makeRequest())) {
      out.push(chunk);
    }

    expect(out).toEqual([
      { textDelta: 'hi' },
      { finishReason: 'stop' },
      { usage: { inputTokens: 10, outputTokens: 5 } },
    ]);
    expect(out.some((c) => c.textDelta === 'LEAK')).toBe(false);
    // content + finish + usage = 3 pulls; the trailing terminator is never read.
    expect(pulls).toBe(3);
  });

  it('exits early even when the finish reason maps to null (unrecognized reason)', async () => {
    const content = {
      choices: [{ index: 0, delta: { content: 'hi' }, finish_reason: null }],
    };
    // convertChunk maps an unrecognized finish_reason to finishReason: null.
    // The early exit must still fire — it keys off the raw chunk, not the map.
    const finish = {
      choices: [{ index: 0, delta: {}, finish_reason: 'some_future_reason' }],
    };
    const usage = {
      choices: [],
      usage: { prompt_tokens: 1, completion_tokens: 1 },
    };
    const leak = {
      choices: [{ index: 0, delta: { content: 'LEAK' }, finish_reason: null }],
    };

    let pulls = 0;
    chatCreateMock.mockReturnValue(
      fakeStream([content, finish, usage, leak], () => {
        pulls++;
      }),
    );

    const provider = openai({ apiKey: 'sk-test', model: 'gpt-5' });
    const out: ProviderChunk[] = [];
    for await (const chunk of provider.stream(makeRequest())) {
      out.push(chunk);
    }

    expect(out.some((c) => c.textDelta === 'LEAK')).toBe(false);
    expect(pulls).toBe(3);
  });

  it('drains the full stream when usage never arrives', async () => {
    const content = {
      choices: [{ index: 0, delta: { content: 'hi' }, finish_reason: null }],
    };
    const finish = {
      choices: [{ index: 0, delta: {}, finish_reason: 'stop' }],
    };

    chatCreateMock.mockReturnValue(fakeStream([content, finish], () => {}));

    const provider = openai({ apiKey: 'sk-test', model: 'gpt-5' });
    const out: ProviderChunk[] = [];
    for await (const chunk of provider.stream(makeRequest())) {
      out.push(chunk);
    }

    expect(out).toEqual([{ textDelta: 'hi' }, { finishReason: 'stop' }]);
  });
});
