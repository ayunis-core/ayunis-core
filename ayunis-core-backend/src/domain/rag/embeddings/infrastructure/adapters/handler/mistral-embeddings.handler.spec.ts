import { Test } from '@nestjs/testing';
import type { TestingModule } from '@nestjs/testing';
import { ConfigService } from '@nestjs/config';
import { Mistral } from '@mistralai/mistralai';
import { RequestTimeoutError } from '@mistralai/mistralai/models/errors';
import { MistralEmbeddingsHandler } from './mistral-embeddings.handler';
import { EmbeddingModel } from 'src/domain/rag/embeddings/domain/embedding-model.entity';
import { ModelProvider } from 'src/domain/models/domain/value-objects/model-provider.enum';
import { EmbeddingDimensions } from 'src/domain/models/domain/value-objects/embedding-dimensions.enum';

jest.mock('@mistralai/mistralai', () => ({
  Mistral: jest.fn().mockImplementation(() => ({
    embeddings: { create: jest.fn() },
  })),
}));

const retryCalls: Array<{
  fn: () => Promise<unknown>;
  retryIfError?: (error: Error) => boolean;
}> = [];
jest.mock('src/common/util/retryWithBackoff', () => ({
  __esModule: true,
  default: (options: {
    fn: () => Promise<unknown>;
    retryIfError?: (error: Error) => boolean;
  }) => {
    retryCalls.push(options);
    return options.fn();
  },
}));

describe('MistralEmbeddingsHandler', () => {
  let handler: MistralEmbeddingsHandler;

  const model = new EmbeddingModel({
    name: 'mistral-embed',
    provider: ModelProvider.MISTRAL,
    displayName: 'Mistral Embed',
    dimensions: EmbeddingDimensions.DIMENSION_1024,
    isArchived: false,
  });

  beforeEach(async () => {
    retryCalls.length = 0;
    (Mistral as unknown as jest.Mock).mockClear();

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        MistralEmbeddingsHandler,
        {
          provide: ConfigService,
          useValue: { get: jest.fn().mockReturnValue('mistral-api-key') },
        },
      ],
    }).compile();

    handler = module.get(MistralEmbeddingsHandler);
  });

  it('bounds each embeddings attempt with a 30s timeout', () => {
    expect(Mistral).toHaveBeenCalledWith(
      expect.objectContaining({ timeoutMs: 30_000 }),
    );
  });

  it('targets the EU server', () => {
    expect(Mistral).toHaveBeenCalledWith(
      expect.objectContaining({ server: 'eu' }),
    );
  });

  it('passes the configured server URL override to the client', async () => {
    (Mistral as unknown as jest.Mock).mockClear();
    await Test.createTestingModule({
      providers: [
        MistralEmbeddingsHandler,
        {
          provide: ConfigService,
          useValue: {
            get: (key: string) =>
              key === 'embeddings.mistral.serverUrl'
                ? 'https://mistral.example'
                : 'mistral-api-key',
          },
        },
      ],
    }).compile();

    expect(Mistral).toHaveBeenCalledWith(
      expect.objectContaining({ serverURL: 'https://mistral.example' }),
    );
  });

  it('retries client-side timeouts instead of failing the run', async () => {
    const client = (Mistral as unknown as jest.Mock).mock.results[0].value as {
      embeddings: { create: jest.Mock };
    };
    client.embeddings.create.mockResolvedValue({
      data: [{ embedding: [0.1, 0.2], index: 0 }],
    });

    await handler.embed(
      ['Wie beantrage ich einen Anwohnerparkausweis?'],
      model,
    );

    expect(retryCalls).toHaveLength(1);
    const { retryIfError } = retryCalls[0];
    expect(retryIfError?.(new RequestTimeoutError('request timed out'))).toBe(
      true,
    );
    expect(retryIfError?.(new Error('schema validation failed'))).toBe(false);
  });

  it('returns embeddings in input order when the provider responds out of order', async () => {
    const client = (Mistral as unknown as jest.Mock).mock.results[0].value as {
      embeddings: { create: jest.Mock };
    };
    client.embeddings.create.mockResolvedValue({
      data: [
        { embedding: [0.2], index: 1 },
        { embedding: [0.1], index: 0 },
      ],
    });

    const { embeddings } = await handler.embed(
      ['Kündigungsfrist', 'Vertragslaufzeit'],
      model,
    );

    expect(embeddings.map(({ text, vector }) => ({ text, vector }))).toEqual([
      { text: 'Kündigungsfrist', vector: [0.1] },
      { text: 'Vertragslaufzeit', vector: [0.2] },
    ]);
  });

  it('reports the input tokens Mistral bills, which embedding is charged by', async () => {
    const client = (Mistral as unknown as jest.Mock).mock.results[0].value as {
      embeddings: { create: jest.Mock };
    };
    client.embeddings.create.mockResolvedValue({
      data: [{ embedding: [0.1], index: 0 }],
      usage: { promptTokens: 17, totalTokens: 17 },
    });

    const { inputTokens } = await handler.embed(['Satzung'], model);

    expect(inputTokens).toBe(17);
  });

  it('reports no input tokens when Mistral leaves out the usage', async () => {
    const client = (Mistral as unknown as jest.Mock).mock.results[0].value as {
      embeddings: { create: jest.Mock };
    };
    client.embeddings.create.mockResolvedValue({
      data: [{ embedding: [0.1], index: 0 }],
    });

    const { inputTokens } = await handler.embed(['Satzung'], model);

    expect(inputTokens).toBeNull();
  });
});
