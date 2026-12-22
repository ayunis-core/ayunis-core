import { createServer, type AddressInfo, type Server, type Socket } from 'net';
import {
  RunContext,
  run,
  type ModelProvider,
  type ProviderChunk,
} from '@ayunis/agent-runtime';
import { normalizeProviderStreamErrors } from '@ayunis/inference';
import type { EventEmitter2 } from '@nestjs/event-emitter';
import { Agent, fetch } from 'undici';
import { ProviderConnectionError } from 'src/common/errors/provider.errors';
import { createLoggerMock } from 'src/common/testing/logger.mock';
import type { LanguageModel } from 'src/domain/models/domain/models/language.model';
import type { RunStreamItem } from 'src/domain/runs/domain/run-pii-masks-update.entity';
import { ManualClock } from 'src/domain/runs/testing/snapshot-throttle.fixture';
import { ModelCallObservabilityHookFactory } from 'src/domain/runs/application/services/agent-runtime/hooks/model-call-observability-hook.factory';
import { adaptRunEventsToStream } from './run-event-stream.adapter';
import { RUN_RETRY_CONFIG } from 'src/domain/runs/application/util/agent-runtime/run-retry-config.util';
import { RuntimeModelRegistry } from './runtime-model.registry';
import { SnapshotThrottle } from 'src/domain/runs/application/util/agent-runtime/snapshot-throttle.util';

const HEADERS =
  'HTTP/1.1 200 OK\r\nContent-Type: text/event-stream\r\n' +
  'Transfer-Encoding: chunked\r\nConnection: close\r\n\r\n';
const chunk = (text: string) =>
  `${Buffer.byteLength(text).toString(16)}\r\n${text}\r\n`;

type Respond = (socket: Socket) => void;

const complete: Respond = (socket) =>
  socket.end(`${HEADERS}${chunk('Hello.')}0\r\n\r\n`);

// The upstream announces a chunk and closes before sending it.
const cutInsideChunk =
  (text: string): Respond =>
  (socket) =>
    socket.end(`${HEADERS}${text ? chunk(text) : ''}ff\r\n`);

// The upstream announces a body length and closes before reaching it.
const cutShortOfContentLength =
  (text: string): Respond =>
  (socket) =>
    socket.end(
      'HTTP/1.1 200 OK\r\nContent-Type: text/event-stream\r\n' +
        `Content-Length: 255\r\nConnection: close\r\n\r\n${text}`,
    );

const cuts = [
  {
    where: 'inside a chunk',
    cutAfter: cutInsideChunk,
    underlyingCode: 'HPE_INVALID_EOF_STATE',
  },
  {
    where: 'short of its Content-Length',
    cutAfter: cutShortOfContentLength,
    underlyingCode: 'UND_ERR_RES_CONTENT_LENGTH_MISMATCH',
  },
];

describe('a provider response truncated by the upstream', () => {
  // Production fetches through this dispatcher (http1-global-dispatcher.ts).
  const dispatcher = new Agent({ allowH2: false });
  let server: Server;
  let responses: Respond[];
  let requests: number;

  beforeEach(async () => {
    requests = 0;
    server = createServer((socket) => {
      socket.once('data', () => responses[requests++]?.(socket));
    });
    await new Promise<void>((resolve) =>
      server.listen(0, '127.0.0.1', resolve),
    );
  });

  afterEach(() => server.close());
  afterAll(() => dispatcher.close());

  async function* readBody(): AsyncIterable<ProviderChunk> {
    const { port } = server.address() as AddressInfo;
    const response = await fetch(`http://127.0.0.1:${port}/`, { dispatcher });
    const decoder = new TextDecoder();
    for await (const bytes of response.body ?? []) {
      yield { textDelta: decoder.decode(bytes as Uint8Array) };
    }
    yield { finishReason: 'stop' };
  }

  const provider: ModelProvider = {
    name: 'stackit:openai/gpt-oss-120b',
    stream: (request) =>
      normalizeProviderStreamErrors(readBody(), {
        stage: 'stream_consumption',
        signal: request.signal,
      }),
  };

  async function runAgainstServer(): Promise<RunStreamItem[]> {
    const context = RunContext.create();
    const models = RuntimeModelRegistry.attach(context);
    models.register(provider, {
      name: 'openai/gpt-oss-120b',
      provider: 'stackit',
    } as LanguageModel);
    const observability = new ModelCallObservabilityHookFactory({
      emitAsync: jest.fn().mockResolvedValue([]),
    } as unknown as EventEmitter2).create({
      userId: '223e4567-e89b-12d3-a456-426614174000',
      orgId: '323e4567-e89b-12d3-a456-426614174000',
      models,
    });
    const events = run({
      instructions: 'Answer the user.',
      model: provider,
      messages: [{ role: 'user', content: [{ type: 'text', text: 'Hello.' }] }],
      context,
      hooks: [observability],
      retry: RUN_RETRY_CONFIG,
    });
    const items: RunStreamItem[] = [];
    for await (const item of adaptRunEventsToStream(
      events,
      '123e4567-e89b-12d3-a456-426614174000',
      createLoggerMock(),
      { models, throttle: new SnapshotThrottle(new ManualClock()) },
    )) {
      items.push(item);
    }
    return items;
  }

  it.each(cuts)(
    'reports a cut $where after visible output as a provider connection failure without replaying the call',
    async ({ cutAfter, underlyingCode }) => {
      responses = [cutAfter('Hello'), complete];

      const error: unknown = await runAgainstServer().catch(
        (caught: unknown) => caught,
      );

      expect(error).toBeInstanceOf(ProviderConnectionError);
      expect(error).toMatchObject({
        code: 'PROVIDER_UNAVAILABLE_CONNECTION_STACKIT',
        metadata: expect.objectContaining({
          provider: 'stackit',
          modelId: 'openai/gpt-oss-120b',
          failureStage: 'stream_consumption',
          underlyingCode,
        }),
      });
      expect(requests).toBe(1);
    },
  );

  it.each(cuts)(
    'retries a cut $where before any output like any other connection failure',
    async ({ cutAfter }) => {
      responses = [cutAfter(''), complete];

      await expect(runAgainstServer()).resolves.not.toHaveLength(0);

      expect(requests).toBe(2);
    },
  );
});
