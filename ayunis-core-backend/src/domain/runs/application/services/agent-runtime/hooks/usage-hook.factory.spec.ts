import {
  MockProvider,
  ModelProviderError,
  run,
  textTurn,
  type ModelProvider,
  type ProviderChunk,
  type RunEvent,
} from '@ayunis/agent-runtime';
import { createLoggerMock } from 'src/common/testing/logger.mock';
import type { LanguageModel } from 'src/domain/models/domain/models/language.model';
import type { UUID } from 'crypto';
import { ModelProvider as CatalogProvider } from 'src/domain/models/domain/value-objects/model-provider.enum';
import type { CollectCriticalUsageCommand } from 'src/domain/usage/application/use-cases/collect-critical-usage/collect-critical-usage.command';
import { Attribution } from 'src/domain/usage/domain/value-objects/attribution';
import { ProviderModel } from 'src/domain/usage/domain/value-objects/provider-model';
import { UsageCategory } from 'src/domain/usage/domain/value-objects/usage-category.enum';
import { aPaidCallFixture } from 'src/iam/quotas/testing/paid-call.fixtures';
import { UsageHookFactory } from './usage-hook.factory';

async function collectEvents(
  events: AsyncIterable<RunEvent>,
): Promise<RunEvent[]> {
  const collected: RunEvent[] = [];
  for await (const event of events) collected.push(event);
  return collected;
}

function providerWithCalls(calls: readonly ProviderChunk[][]): ModelProvider {
  let callIndex = 0;
  return {
    name: 'runtime-resolved-provider',
    async *stream() {
      const chunks = calls[callIndex] ?? [];
      callIndex += 1;
      for (const chunk of chunks) yield chunk;
    },
  };
}

const messages = [
  {
    role: 'user' as const,
    content: [{ type: 'text' as const, text: 'When does the office open?' }],
  },
];

const catalogModel = {
  name: 'mistral-large-4',
  provider: CatalogProvider.MISTRAL,
  inputTokenCost: 2,
  outputTokenCost: 6,
  consumesCredits: true,
} as LanguageModel;
const principal = {
  userId: '77777777-7777-4777-8777-777777777777' as UUID,
  orgId: '88888888-8888-4888-8888-888888888888' as UUID,
};

const billing = {
  organizationId: principal.orgId,
  attribution: Attribution.user(principal.userId),
  category: UsageCategory.CHAT,
};

function recordedChatUsage(
  inputTokens: number,
  outputTokens: number,
): CollectCriticalUsageCommand {
  return expect.objectContaining({
    organizationId: principal.orgId,
    attribution: Attribution.user(principal.userId),
    category: UsageCategory.CHAT,
    consumption: expect.objectContaining({
      providerModel: new ProviderModel(
        CatalogProvider.MISTRAL,
        'mistral-large-4',
      ),
      inputTokens,
      outputTokens,
    }) as unknown,
    requestId: expect.any(String) as unknown,
    mode: null,
    executionPath: 'agent_runtime',
  }) as CollectCriticalUsageCommand;
}
const freeCatalogModel = {
  name: 'Open Municipal Assistant',
  consumesCredits: false,
} as LanguageModel;

function rateLimitedOnOpenStream(): ModelProviderError {
  return new ModelProviderError({
    kind: 'rate_limit',
    stage: 'stream_consumption',
    retryAfterMs: 0,
    cause: new Error('token rate limit exceeded'),
  });
}

function silentStreamTimeout(): ModelProviderError {
  return new ModelProviderError({
    kind: 'timeout',
    stage: 'stream_consumption',
    cause: new Error('response did not start'),
  });
}

function usageHookFactory(collectCritical: jest.Mock): UsageHookFactory {
  const paidCalls = aPaidCallFixture();
  paidCalls.usage.mockImplementation(collectCritical);
  return new UsageHookFactory(paidCalls.recordPaidCall);
}

describe('UsageHookFactory', () => {
  it('records every call outcome with the actual call model and model-call ID', async () => {
    const collectCritical = jest.fn().mockResolvedValue(undefined);
    const factory = usageHookFactory(collectCritical);
    const provider = providerWithCalls([
      [
        {
          usage: { cacheReadInputTokens: 7 },
          finishReason: 'stop',
        },
      ],
      [
        {
          textDelta: 'The office opens at 8.',
          usage: {
            inputTokens: 12,
            outputTokens: 6,
            cacheReadInputTokens: 3,
            cacheWriteInputTokens: 2,
          },
          finishReason: 'stop',
        },
      ],
    ]);
    const resolveModel = jest.fn().mockReturnValue(catalogModel);
    const modelCallIds: string[] = [];
    const outcomes: string[] = [];

    await collectEvents(
      run({
        instructions: 'Answer municipal service questions.',
        model: provider,
        messages,
        hooks: [
          {
            name: 'capture-model-calls',
            beforeModelCall: (ctx) => {
              modelCallIds.push(ctx.modelCallId);
            },
            afterModelCall: (ctx) => {
              outcomes.push(ctx.outcome.type);
            },
          },
          factory.create({ billing, mode: null, resolveModel }),
        ],
        retry: { maxRetries: 1 },
      }),
    );

    expect(outcomes).toEqual(['rejected', 'accepted']);
    expect(resolveModel).toHaveBeenCalledTimes(2);
    expect(resolveModel).toHaveBeenNthCalledWith(1, provider);
    expect(resolveModel).toHaveBeenNthCalledWith(2, provider);
    expect(collectCritical).toHaveBeenNthCalledWith(1, recordedChatUsage(7, 0));
    expect(collectCritical).toHaveBeenNthCalledWith(
      2,
      recordedChatUsage(17, 6),
    );
    expect(
      collectCritical.mock.calls.map(
        (call) => (call[0] as CollectCriticalUsageCommand).requestId,
      ),
    ).toEqual(modelCallIds);
  });

  it('lets the run continue only once the model call is recorded', async () => {
    const paidCalls = aPaidCallFixture();
    paidCalls.usage.mockImplementation(async () => {
      await new Promise((resolve) => setImmediate(resolve));
      paidCalls.steps.push('record');
    });
    const calls = [
      [{ usage: { inputTokens: 7 }, finishReason: 'stop' as const }],
      [
        {
          textDelta: 'The office opens at 8.',
          usage: { inputTokens: 12, outputTokens: 6 },
          finishReason: 'stop' as const,
        },
      ],
    ];
    const provider: ModelProvider = {
      name: 'runtime-resolved-provider',
      async *stream() {
        paidCalls.steps.push('provider');
        for (const chunk of calls.shift() ?? []) yield chunk;
      },
    };

    for await (const event of run({
      instructions: 'Answer municipal service questions.',
      model: provider,
      messages,
      hooks: [
        new UsageHookFactory(paidCalls.recordPaidCall).create({
          billing,
          mode: null,
          resolveModel: () => catalogModel,
        }),
      ],
      retry: { maxRetries: 1 },
    })) {
      if (event.type === 'run_end') paidCalls.steps.push(event.status);
    }

    expect(paidCalls.steps).toEqual([
      'provider',
      'record',
      'provider',
      'record',
      'completed',
    ]);
  });

  it('records a reported zero-token dimension', async () => {
    const collectCritical = jest.fn().mockResolvedValue(undefined);
    const factory = usageHookFactory(collectCritical);
    const provider = new MockProvider([
      textTurn('No additional context was needed.', { inputTokens: 0 }),
    ]);

    await collectEvents(
      run({
        instructions: 'Answer municipal service questions.',
        model: provider,
        messages,
        hooks: [
          factory.create({
            billing,
            mode: null,
            resolveModel: () => catalogModel,
          }),
        ],
      }),
    );

    expect(collectCritical).toHaveBeenCalledWith(recordedChatUsage(0, 0));
  });

  it('fails closed after a paid call emits output without usage', async () => {
    const collectCritical = jest.fn();
    const factory = usageHookFactory(collectCritical);
    const provider = new MockProvider([textTurn('The office opens at 8.', {})]);

    const completedEvents = await collectEvents(
      run({
        instructions: 'Answer municipal service questions.',
        model: provider,
        messages,
        hooks: [
          factory.create({
            billing,
            mode: null,
            resolveModel: () => catalogModel,
          }),
        ],
        retry: { maxRetries: 2 },
      }),
    );

    expect(provider.requests).toHaveLength(1);
    expect(
      completedEvents
        .filter(
          (event): event is Extract<RunEvent, { type: 'text_delta' }> =>
            event.type === 'text_delta',
        )
        .map((event) => event.delta)
        .join(''),
    ).toBe('The office opens at 8.');
    expect(completedEvents.at(-1)).toMatchObject({
      type: 'run_end',
      status: 'error',
    });
    expect(collectCritical).not.toHaveBeenCalled();
  });

  it('blocks retries after a completed paid call reports no usage', async () => {
    const collectCritical = jest.fn();
    const factory = usageHookFactory(collectCritical);
    const stream = jest.fn(async function* () {
      yield { finishReason: 'stop' as const };
    });
    const provider: ModelProvider = {
      name: 'runtime-resolved-provider',
      stream,
    };

    const completedEvents = await collectEvents(
      run({
        instructions: 'Answer municipal service questions.',
        model: provider,
        messages,
        hooks: [
          factory.create({
            billing,
            mode: null,
            resolveModel: () => catalogModel,
          }),
        ],
        retry: { maxRetries: 2 },
      }),
    );

    expect(stream).toHaveBeenCalledTimes(1);
    expect(completedEvents.at(-1)).toMatchObject({
      type: 'run_end',
      status: 'error',
    });
    expect(collectCritical).not.toHaveBeenCalled();
  });

  it('warns instead of failing when the run is cancelled after a paid call consumed provider data', async () => {
    const logger = createLoggerMock();
    const controller = new AbortController();
    const collectCritical = jest.fn();
    const factory = usageHookFactory(collectCritical);
    const stream = jest.fn(async function* () {
      yield {};
      controller.abort();
      throw Object.assign(new Error('aborted'), { name: 'AbortError' });
    });
    const provider: ModelProvider = {
      name: 'runtime-resolved-provider',
      stream,
    };

    const completedEvents = await collectEvents(
      run({
        instructions: 'Answer municipal service questions.',
        model: provider,
        messages,
        hooks: [
          factory.create({
            billing,
            mode: null,
            resolveModel: () => catalogModel,
          }),
        ],
        signal: controller.signal,
      }),
    );

    expect(stream).toHaveBeenCalledTimes(1);
    expect(completedEvents.at(-1)).toMatchObject({
      type: 'run_end',
      status: 'aborted',
    });
    expect(completedEvents).not.toContainEqual(
      expect.objectContaining({ type: 'error' }),
    );
    expect(collectCritical).not.toHaveBeenCalled();
    expect(logger.warn).toHaveBeenCalledWith(
      {
        execution_path: 'agent_runtime',
        modelCallId: expect.any(String),
        provider: 'mistral',
        model: 'mistral-large-4',
        trigger: 'initial',
        callSequence: 1,
        outcome: 'aborted',
        providerConsumptionStarted: true,
        producedOutput: false,
      },
      'Usage unknown for a model call the consumer ended',
    );
  });

  it('warns instead of failing when the consumer leaves a paid stream before its usage chunk', async () => {
    const logger = createLoggerMock();
    const collectCritical = jest.fn();
    const factory = usageHookFactory(collectCritical);
    const outcomes: string[] = [];
    const stream = jest.fn(async function* () {
      yield { textDelta: 'The office opens' };
      yield { textDelta: ' at 8.' };
      await new Promise(() => undefined);
    });
    const provider: ModelProvider = {
      name: 'runtime-resolved-provider',
      stream,
    };
    const leaveAfterFirstDelta = async (): Promise<void> => {
      for await (const event of run({
        instructions: 'Answer municipal service questions.',
        model: provider,
        messages,
        hooks: [
          {
            name: 'capture-outcomes',
            afterModelCall: (ctx) => {
              outcomes.push(ctx.outcome.type);
            },
          },
          factory.create({
            billing,
            mode: null,
            resolveModel: () => catalogModel,
          }),
        ],
      })) {
        if (event.type === 'text_delta') break;
      }
    };

    await expect(leaveAfterFirstDelta()).resolves.toBeUndefined();

    expect(outcomes).toEqual(['consumer_abandoned']);
    expect(collectCritical).not.toHaveBeenCalled();
    expect(logger.warn).toHaveBeenCalledWith(
      {
        execution_path: 'agent_runtime',
        modelCallId: expect.any(String),
        provider: 'mistral',
        model: 'mistral-large-4',
        trigger: 'initial',
        callSequence: 1,
        outcome: 'consumer_abandoned',
        providerConsumptionStarted: true,
        producedOutput: true,
      },
      'Usage unknown for a model call the consumer ended',
    );
  });

  it('still records usage reported before the consumer left the stream', async () => {
    const collectCritical = jest.fn().mockResolvedValue(undefined);
    const factory = usageHookFactory(collectCritical);
    const provider: ModelProvider = {
      name: 'runtime-resolved-provider',
      async *stream() {
        yield { usage: { inputTokens: 12 } };
        yield { textDelta: 'The office opens' };
        await new Promise(() => undefined);
      },
    };

    for await (const event of run({
      instructions: 'Answer municipal service questions.',
      model: provider,
      messages,
      hooks: [
        factory.create({
          billing,
          mode: null,
          resolveModel: () => catalogModel,
        }),
      ],
    })) {
      if (event.type === 'text_delta') break;
    }

    expect(collectCritical).toHaveBeenCalledWith(recordedChatUsage(12, 0));
  });

  it('blocks retries after hidden paid output arrives without usage', async () => {
    const collectCritical = jest.fn();
    const factory = usageHookFactory(collectCritical);
    const stream = jest.fn(async function* () {
      yield {
        toolCallDeltas: [
          {
            index: 0,
            id: 'lookup-1',
            name: 'lookup_permit',
            argumentsDelta: '{',
          },
        ],
        finishReason: 'stop' as const,
      };
    });
    const provider: ModelProvider = {
      name: 'runtime-resolved-provider',
      stream,
    };

    const completedEvents = await collectEvents(
      run({
        instructions: 'Answer municipal service questions.',
        model: provider,
        messages,
        hooks: [
          factory.create({
            billing,
            mode: null,
            resolveModel: () => catalogModel,
          }),
        ],
        retry: { maxRetries: 2 },
      }),
    );

    expect(stream).toHaveBeenCalledTimes(1);
    expect(completedEvents.at(-1)).toMatchObject({
      type: 'run_end',
      status: 'error',
    });
    expect(collectCritical).not.toHaveBeenCalled();
  });

  it('retries a paid call the provider rate-limited on an open stream without billing it', async () => {
    const collectCritical = jest.fn().mockResolvedValue(undefined);
    const factory = usageHookFactory(collectCritical);
    const stream = jest
      .fn()
      .mockImplementationOnce(async function* () {
        yield* [];
        throw rateLimitedOnOpenStream();
      })
      .mockImplementationOnce(async function* () {
        yield {
          textDelta: 'The office opens at 8.',
          usage: { inputTokens: 12, outputTokens: 6 },
          finishReason: 'stop' as const,
        };
      });
    const provider: ModelProvider = {
      name: 'runtime-resolved-provider',
      stream,
    };

    const completedEvents = await collectEvents(
      run({
        instructions: 'Answer municipal service questions.',
        model: provider,
        messages,
        hooks: [
          factory.create({
            billing,
            mode: null,
            resolveModel: () => catalogModel,
          }),
        ],
        retry: { maxRetries: 1 },
      }),
    );

    expect(stream).toHaveBeenCalledTimes(2);
    expect(completedEvents.at(-1)).toMatchObject({
      type: 'run_end',
      status: 'completed',
    });
    expect(collectCritical).toHaveBeenCalledTimes(1);
    expect(collectCritical).toHaveBeenCalledWith(recordedChatUsage(12, 6));
  });

  it('surfaces an exhausted rate limit as a provider failure, not an accounting failure', async () => {
    const collectCritical = jest.fn();
    const factory = usageHookFactory(collectCritical);
    const provider: ModelProvider = {
      name: 'runtime-resolved-provider',
      async *stream() {
        yield* [];
        throw rateLimitedOnOpenStream();
      },
    };

    const completedEvents = await collectEvents(
      run({
        instructions: 'Answer municipal service questions.',
        model: provider,
        messages,
        hooks: [
          factory.create({
            billing,
            mode: null,
            resolveModel: () => catalogModel,
          }),
        ],
        retry: { maxRetries: 0 },
      }),
    );

    expect(completedEvents).toContainEqual(
      expect.objectContaining({ type: 'error', code: 'PROVIDER_FAILED' }),
    );
    expect(completedEvents).not.toContainEqual(
      expect.objectContaining({ type: 'error', code: 'HOOK_FAILED' }),
    );
    expect(collectCritical).not.toHaveBeenCalled();
  });

  it.each([
    [
      'a silent stream that timed out',
      async function* (): AsyncGenerator<ProviderChunk> {
        yield* [];
        throw silentStreamTimeout();
      },
    ],
    [
      'a stream that ended without a single chunk',
      async function* (): AsyncGenerator<ProviderChunk> {
        yield* [];
      },
    ],
  ])('retries %s and bills only the answer', async (_, silentCall) => {
    const logger = createLoggerMock();
    const collectCritical = jest.fn().mockResolvedValue(undefined);
    const factory = usageHookFactory(collectCritical);
    const stream = jest
      .fn()
      .mockImplementationOnce(silentCall)
      .mockImplementationOnce(async function* () {
        yield {
          textDelta: 'The office opens at 8.',
          usage: { inputTokens: 12, outputTokens: 6 },
          finishReason: 'stop' as const,
        };
      });

    const events = await collectEvents(
      run({
        instructions: 'Answer municipal service questions.',
        model: { name: 'runtime-resolved-provider', stream },
        messages,
        hooks: [
          factory.create({
            billing,
            mode: null,
            resolveModel: () => catalogModel,
          }),
        ],
        retry: { maxRetries: 1, backoff: { initialDelayMs: 0 } },
      }),
    );

    expect(stream).toHaveBeenCalledTimes(2);
    expect(events.at(-1)).toMatchObject({
      type: 'run_end',
      status: 'completed',
    });
    expect(collectCritical).toHaveBeenCalledTimes(1);
    expect(collectCritical).toHaveBeenCalledWith(recordedChatUsage(12, 6));
    expect(logger.warn).toHaveBeenCalledWith(
      expect.objectContaining({
        model: 'mistral-large-4',
        providerConsumptionStarted: false,
      }),
      'Usage unknown for a model call that returned nothing',
    );
  });

  it('reports a provider that stays silent as a provider failure, not an accounting failure', async () => {
    const collectCritical = jest.fn();
    const factory = usageHookFactory(collectCritical);

    const events = await collectEvents(
      run({
        instructions: 'Answer municipal service questions.',
        model: {
          name: 'runtime-resolved-provider',
          async *stream() {
            yield* [];
            throw silentStreamTimeout();
          },
        },
        messages,
        hooks: [
          factory.create({
            billing,
            mode: null,
            resolveModel: () => catalogModel,
          }),
        ],
        retry: { maxRetries: 0 },
      }),
    );

    expect(events).toContainEqual(
      expect.objectContaining({ type: 'error', code: 'PROVIDER_FAILED' }),
    );
    expect(collectCritical).not.toHaveBeenCalled();
  });

  it('fails closed when a paid stream breaks after its first chunk without usage', async () => {
    const collectCritical = jest.fn();
    const factory = usageHookFactory(collectCritical);
    const stream = jest.fn(async function* () {
      yield {
        toolCallDeltas: [{ index: 0, id: 'lookup-1', name: 'lookup_permit' }],
      };
      throw new ModelProviderError({
        kind: 'server',
        stage: 'stream_consumption',
        cause: new Error('upstream stream failed'),
      });
    });

    const events = await collectEvents(
      run({
        instructions: 'Answer municipal service questions.',
        model: { name: 'runtime-resolved-provider', stream },
        messages,
        hooks: [
          factory.create({
            billing,
            mode: null,
            resolveModel: () => catalogModel,
          }),
        ],
        retry: { maxRetries: 2 },
      }),
    );

    expect(stream).toHaveBeenCalledTimes(1);
    expect(events).toContainEqual(
      expect.objectContaining({
        type: 'error',
        code: 'HOOK_FAILED',
        details: expect.objectContaining({ hookName: 'ayunis-usage' }),
      }),
    );
    expect(collectCritical).not.toHaveBeenCalled();
  });

  it('allows free-model output without usage', async () => {
    const collectCritical = jest.fn();
    const factory = usageHookFactory(collectCritical);
    const provider = new MockProvider([textTurn('The office opens at 8.', {})]);

    const completedEvents = await collectEvents(
      run({
        instructions: 'Answer municipal service questions.',
        model: provider,
        messages,
        hooks: [
          factory.create({
            billing,
            mode: null,
            resolveModel: () => freeCatalogModel,
          }),
        ],
      }),
    );

    expect(completedEvents.at(-1)).toMatchObject({
      type: 'run_end',
      status: 'completed',
    });
    expect(collectCritical).not.toHaveBeenCalled();
  });

  it('blocks retry when critical usage persistence fails', async () => {
    const persistenceError = new Error('Usage database unavailable');
    const collectCritical = jest.fn().mockRejectedValue(persistenceError);
    const factory = usageHookFactory(collectCritical);
    const stream = jest.fn(async function* () {
      yield {
        usage: { inputTokens: 12 },
        finishReason: 'stop' as const,
      };
    });
    const provider: ModelProvider = {
      name: 'runtime-resolved-provider',
      stream,
    };

    const completedEvents = await collectEvents(
      run({
        instructions: 'Answer municipal service questions.',
        model: provider,
        messages,
        hooks: [
          factory.create({
            billing,
            mode: null,
            resolveModel: () => catalogModel,
          }),
        ],
        retry: { maxRetries: 1 },
      }),
    );

    expect(stream).toHaveBeenCalledTimes(1);
    expect(completedEvents.at(-1)).toMatchObject({
      type: 'run_end',
      status: 'error',
    });
  });
});
