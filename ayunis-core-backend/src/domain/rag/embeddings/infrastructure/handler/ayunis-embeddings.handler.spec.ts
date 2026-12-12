import { createServer, type IncomingHttpHeaders, type Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import { ConfigService } from '@nestjs/config';
import { embeddingsConfig } from 'src/config/embeddings.config';
import { ProviderUnavailableError } from 'src/common/errors/provider.errors';
import { EmbeddingsHandlerRegistry } from 'src/domain/rag/embeddings/application/embeddings-handler.registry';
import {
  NoEmbeddingsProviderAvailableError,
  NoEmbeddingsReturnedError,
} from 'src/domain/rag/embeddings/application/embeddings.errors';
import { EmbedTextUseCase } from 'src/domain/rag/embeddings/application/use-cases/embed-text/embed-text.use-case';
import { EmbedTextCommand } from 'src/domain/rag/embeddings/application/use-cases/embed-text/embed-text.command';
import { EmbeddingInputType } from 'src/domain/rag/embeddings/domain/embedding-input-type.enum';
import { EmbeddingModel } from 'src/domain/rag/embeddings/domain/embedding-model.entity';
import { EmbeddingsProvider } from 'src/domain/rag/embeddings/domain/embeddings-provider.enum';
import { EmbeddingDimensions } from 'src/domain/models/domain/value-objects/embedding-dimensions.enum';
import { ModelProvider } from 'src/domain/models/domain/value-objects/model-provider.enum';
import { AyunisEmbeddingsHandler } from './ayunis-embeddings.handler';

const TOKEN = 'inference-token';

interface ReceivedRequest {
  url: string | undefined;
  headers: IncomingHttpHeaders;
  body: unknown;
}

interface StubResponse {
  status: number;
  body: unknown;
}

const model = new EmbeddingModel({
  name: 'ayunis-embed-1',
  provider: ModelProvider.AYUNIS,
  displayName: 'Ayunis Embed',
  dimensions: EmbeddingDimensions.DIMENSION_1024,
  isArchived: false,
});

describe('AyunisEmbeddingsHandler', () => {
  let server: Server;
  let baseUrl: string;
  let received: ReceivedRequest[];
  let respond: (body: { texts: string[] }) => StubResponse;
  const env = { ...process.env };

  beforeAll(async () => {
    server = createServer((req, res) => {
      let raw = '';
      req.on('data', (chunk: Buffer) => (raw += chunk.toString()));
      req.on('end', () => {
        const body = JSON.parse(raw) as { texts: string[] };
        received.push({ url: req.url, headers: req.headers, body });
        const { status, body: responseBody } = respond(body);
        res.writeHead(status, { 'content-type': 'application/json' });
        res.end(JSON.stringify(responseBody));
      });
    });
    await new Promise<void>((resolve) =>
      server.listen(0, '127.0.0.1', resolve),
    );
    baseUrl = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
  });

  afterAll(async () => {
    process.env = env;
    await new Promise((resolve) => server.close(resolve));
  });

  beforeEach(() => {
    process.env = { ...env };
    process.env.AYUNIS_INFERENCE_BASE_URL = baseUrl;
    process.env.AYUNIS_INFERENCE_AUTH_TOKEN = TOKEN;
    received = [];
    respond = ({ texts }) => ({
      status: 200,
      body: { embeddings: texts.map((_, i) => [i, i + 0.5]) },
    });
  });

  // Built per test: the configuration reads the environment when created.
  const registry = () => {
    const configService = new ConfigService({
      embeddings: embeddingsConfig(),
    });
    const handlers = new EmbeddingsHandlerRegistry(configService);
    handlers.registerHandler(
      EmbeddingsProvider.AYUNIS,
      new AyunisEmbeddingsHandler(configService),
    );
    return handlers;
  };
  const embedText = () =>
    new EmbedTextUseCase(registry(), {
      run: (_priority: unknown, fn: () => Promise<unknown>) => fn(),
    } as never);
  const embed = (texts: string[], inputType = EmbeddingInputType.PASSAGE) =>
    embedText().execute(new EmbedTextCommand({ model, texts, inputType }));

  it.each([EmbeddingInputType.PASSAGE, EmbeddingInputType.QUERY])(
    'sends the catalogue model name and input type %s to /embed with the bearer token',
    async (inputType) => {
      await embed(['Wie beantrage ich einen Anwohnerparkausweis?'], inputType);

      expect(received).toEqual([
        expect.objectContaining({
          url: '/embed',
          headers: expect.objectContaining({
            authorization: `Bearer ${TOKEN}`,
          }),
          body: {
            model: 'ayunis-embed-1',
            input_type: inputType,
            texts: ['Wie beantrage ich einen Anwohnerparkausweis?'],
          },
        }),
      ]);
    },
  );

  it('pairs each vector with its text in input order and reports no usage', async () => {
    const { embeddings, inputTokens } = await embed([
      'Kündigungsfrist',
      'Vertragslaufzeit',
    ]);

    expect(embeddings.map(({ text, vector }) => ({ text, vector }))).toEqual([
      { text: 'Kündigungsfrist', vector: [0, 0.5] },
      { text: 'Vertragslaufzeit', vector: [1, 1.5] },
    ]);
    expect(inputTokens).toBeNull();
  });

  it('rejects an answer whose vectors do not match the texts instead of pairing them wrongly', async () => {
    respond = () => ({ status: 200, body: { embeddings: [[0.1, 0.2]] } });

    await expect(
      embed(['Kündigungsfrist', 'Vertragslaufzeit']),
    ).rejects.toBeInstanceOf(NoEmbeddingsReturnedError);
  });

  it.each(['AYUNIS_INFERENCE_BASE_URL', 'AYUNIS_INFERENCE_AUTH_TOKEN'])(
    'reports the provider unavailable without %s',
    async (variable) => {
      delete process.env[variable];

      expect(registry().getAvailableProviders()).toEqual([]);
      await expect(embed(['Satzung'])).rejects.toBeInstanceOf(
        NoEmbeddingsProviderAvailableError,
      );
      expect(received).toHaveLength(0);
    },
  );

  it('is not enabled by the legacy AYUNIS_BASE_URL of the Ollama chat models', () => {
    delete process.env.AYUNIS_INFERENCE_BASE_URL;
    delete process.env.AYUNIS_INFERENCE_AUTH_TOKEN;
    process.env.AYUNIS_BASE_URL = 'https://ollama.ayunis.example';
    process.env.AYUNIS_AUTH_TOKEN = 'ollama-token';

    expect(registry().getAvailableProviders()).toEqual([]);
  });

  it('classifies an unreachable service as a connection failure of provider ayunis', async () => {
    const closed = createServer();
    await new Promise<void>((resolve) =>
      closed.listen(0, '127.0.0.1', resolve),
    );
    const { port } = closed.address() as AddressInfo;
    await new Promise((resolve) => closed.close(resolve));
    process.env.AYUNIS_INFERENCE_BASE_URL = `http://127.0.0.1:${port}`;

    await expect(embed(['Satzung'])).rejects.toMatchObject({
      code: 'PROVIDER_UNAVAILABLE_CONNECTION_AYUNIS',
      context: expect.objectContaining({
        provider: 'ayunis',
        modelId: 'ayunis-embed-1',
      }),
    });
  });

  it.each([
    [503, 'PROVIDER_UNAVAILABLE_SERVER_AYUNIS'],
    [504, 'PROVIDER_UNAVAILABLE_TIMEOUT_AYUNIS'],
  ])('classifies a %i answer as unavailable', async (status, code) => {
    respond = () => ({ status, body: { detail: 'Backend overloaded' } });

    await expect(embed(['Satzung'])).rejects.toMatchObject({ code });
  });

  it('keeps a rejected token distinct from an outage', async () => {
    respond = () => ({
      status: 401,
      body: { detail: 'Missing or invalid bearer token' },
    });

    const result = embed(['Satzung']);

    await expect(result).rejects.toMatchObject({ status: 401 });
    await expect(result).rejects.not.toBeInstanceOf(ProviderUnavailableError);
  });
});
