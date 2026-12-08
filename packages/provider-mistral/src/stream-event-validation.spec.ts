import { ModelProviderError } from '@ayunis/inference';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { mistral } from './mistral-provider';

// Runs against the real SDK: the failure is the SDK's own schema check on
// each stream event, so a mocked client cannot reproduce it.
const sseResponse = (...events: string[]): Response =>
  new Response(events.map((event) => `data: ${event}\n\n`).join(''), {
    status: 200,
    headers: { 'content-type': 'text/event-stream' },
  });

const textChunk = JSON.stringify({
  id: 'cmpl-1',
  model: 'mistral-large-latest',
  choices: [{ index: 0, delta: { content: 'hello' }, finish_reason: null }],
});

// The wire event behind the production failures was not retained. Any JSON
// object without `id`, `model` and `choices` fails the same way.
const nonChunkEvent = JSON.stringify({
  object: 'error',
  message: 'Service unavailable.',
});

const request = { instructions: '', messages: [], tools: [] };

const streamFrom = (response: Response) => {
  vi.stubGlobal('fetch', vi.fn().mockResolvedValue(response));
  return mistral({ apiKey: 'sk-test', model: 'mistral-large-latest' })
    .stream(request)
    [Symbol.asyncIterator]();
};

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('stream events that are not completion chunks', () => {
  it('fails as a provider server fault before any output', async () => {
    const output = streamFrom(sseResponse(nonChunkEvent));

    const failure = await output.next().catch((error: unknown) => error);

    expect(failure).toBeInstanceOf(ModelProviderError);
    expect(failure).toMatchObject({
      kind: 'server',
      stage: 'stream_consumption',
      cause: { name: 'ZodError' },
    });
  });

  it('fails as a provider server fault after partial output', async () => {
    const output = streamFrom(sseResponse(textChunk, nonChunkEvent));

    await expect(output.next()).resolves.toMatchObject({
      value: { textDelta: 'hello' },
    });
    await expect(output.next()).rejects.toMatchObject({
      kind: 'server',
      stage: 'stream_consumption',
    });
  });
});
