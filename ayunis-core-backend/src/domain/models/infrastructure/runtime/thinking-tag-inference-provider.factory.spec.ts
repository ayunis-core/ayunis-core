import type { ModelProvider, ProviderChunk } from '@ayunis/inference';
import { accumulateResponse } from 'src/domain/models/application/helpers/accumulate-response.helper';
import type { Model } from 'src/domain/models/domain/model.entity';
import { ThinkingTagInferenceProviderFactory } from './thinking-tag-inference-provider.factory';

class TestFactory extends ThinkingTagInferenceProviderFactory {
  constructor(private readonly chunks: ProviderChunk[]) {
    super();
  }
  protected createProvider(): ModelProvider {
    const chunks = this.chunks;
    return {
      name: 'test:think-tags',
      async *stream() {
        for (const chunk of chunks) yield chunk;
      },
    };
  }
}

const model = {
  id: '00000000-0000-4000-8000-000000000001',
  updatedAt: new Date('2026-01-01T00:00:00Z'),
} as unknown as Model;

describe('ThinkingTagInferenceProviderFactory', () => {
  it('splits inline <think> reasoning out of the resolved provider stream', async () => {
    const provider = new TestFactory([
      { textDelta: '<think>reasoning</think>' },
      { textDelta: 'the answer' },
      { finishReason: 'stop' },
    ]).resolveProvider(model);

    const response = await accumulateResponse(
      provider.stream({ instructions: '', messages: [], tools: [] }),
    );

    expect(response.content).toEqual([
      { type: 'thinking', thinking: 'reasoning', id: null, signature: null },
      { type: 'text', text: 'the answer', providerMetadata: null },
    ]);
  });
});
