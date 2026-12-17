import { createLoggerMock } from 'src/common/testing/logger.mock';
import {
  DEFAULT_MODEL_CALL_IDLE_TIMEOUT_MS,
  ModelProviderError,
  RunContext,
  run,
  type Hook,
  type ModelProvider,
  type ProviderFailureFacts,
  type RunEvent,
  type RunEventPayload,
} from '@ayunis/agent-runtime';
import type { EventEmitter2 } from '@nestjs/event-emitter';
import type { UUID } from 'crypto';
import type { AssistantMessage } from 'src/domain/messages/domain/messages/assistant-message.entity';
import type { LanguageModel } from 'src/domain/models/domain/models/language.model';
import { ToolResultMessage } from 'src/domain/messages/domain/messages/tool-result-message.entity';
import type { TextMessageContent } from 'src/domain/messages/domain/message-contents/text-message-content.entity';
import { ToolUseMessageContent } from 'src/domain/messages/domain/message-contents/tool-use.message-content.entity';
import {
  ProviderConnectionError,
  ProviderRequestRejectedError,
  ProviderServerError,
  ProviderTimeoutError,
} from 'src/common/errors/provider.errors';
import {
  InferenceFailedError,
  InferenceStreamStalledError,
  InferenceImageTooLargeError,
  InferenceMalformedToolCallError,
} from 'src/domain/models/application/models.errors';
import { InferenceOutputLimitError } from 'src/domain/models/application/inference-output.errors';
import {
  RunPiiMasksUpdate,
  type RunStreamItem,
} from 'src/domain/runs/domain/run-pii-masks-update.entity';
import {
  RunAnonymizationUnavailableError,
  RunContextBudgetExceededError,
  RunMaxIterationsReachedError,
  RunToolRepeatedlyFailingError,
  RunUsageAccountingFailedError,
  type RunExecutionFailedError,
} from 'src/domain/runs/application/runs.errors';
import { adaptRunEventsToStream } from './run-event-stream.adapter';
import { SnapshotThrottle } from 'src/domain/runs/application/util/agent-runtime/snapshot-throttle.util';
import { ManualClock } from 'src/domain/runs/testing/snapshot-throttle.fixture';
import { THREAD_PII_MASKS_EVENT } from 'src/domain/runs/application/util/agent-runtime/masks-event.util';
import {
  COMPACTION_FAILED_EVENT,
  COMPACTION_FINISHED_EVENT,
  COMPACTION_STARTED_EVENT,
} from 'src/domain/runs/application/util/agent-runtime/compaction-events.util';
import { RunCompactionStatus } from 'src/domain/runs/domain/run-compaction-status';
import { RuntimeModelRegistry } from './runtime-model.registry';
import { ModelCallObservabilityHookFactory } from 'src/domain/runs/application/services/agent-runtime/hooks/model-call-observability-hook.factory';
import { UsageHookFactory } from 'src/domain/runs/application/services/agent-runtime/hooks/usage-hook.factory';
import { Attribution } from 'src/domain/usage/domain/value-objects/attribution';
import { UsageCategory } from 'src/domain/usage/domain/value-objects/usage-category.enum';
import { aPaidCallFixture } from 'src/iam/quotas/testing/paid-call.fixtures';
import {
  CreditBudgetExceededError,
  NoActiveSubscriptionError,
} from 'src/iam/subscriptions/application/subscription.errors';
import { TrialCreditsExhaustedError } from 'src/iam/trials/application/trial.errors';
import { FairUseLimitReachedError } from 'src/iam/quotas/application/quotas.errors';
import {
  ApiKeyCreditLimitExceededError,
  TeamCreditLimitExceededError,
  UserCreditLimitExceededError,
} from 'src/iam/credit-limits/application/credit-limits.errors';

const threadId = '123e4567-e89b-12d3-a456-426614174000' as UUID;

function stamp(payload: RunEventPayload): RunEvent {
  return {
    ...payload,
    runId: 'run-1',
    depth: 0,
    path: ['run-1'],
    timestamp: '2026-07-17T00:00:00.000Z',
  };
}

async function* eventsFrom(
  payloads: RunEventPayload[],
): AsyncIterable<RunEvent> {
  for (const payload of payloads) {
    yield stamp(payload);
  }
}

async function collect(
  events: AsyncIterable<RunEvent>,
  logger = createLoggerMock(),
  models?: RuntimeModelRegistry,
): Promise<RunStreamItem[]> {
  const items: RunStreamItem[] = [];
  for await (const item of adaptRunEventsToStream(events, threadId, logger, {
    models,
    throttle: new SnapshotThrottle(new ManualClock()),
  })) {
    items.push(item);
  }
  return items;
}

function runtimeModels(
  runtimeProviderName = 'anthropic:claude-sonnet-4-5',
  model = { name: 'claude-sonnet-4-5', provider: 'anthropic' } as LanguageModel,
): RuntimeModelRegistry {
  const registry = new RuntimeModelRegistry();
  registry.register(
    {
      name: runtimeProviderName,
      stream: () => {
        throw new Error('Runtime provider is not called by adapter tests');
      },
    },
    model,
  );
  return registry;
}

async function collectWithOutcome(events: AsyncIterable<RunEvent>) {
  const generator = adaptRunEventsToStream(
    events,
    threadId,
    createLoggerMock(),
    { throttle: new SnapshotThrottle(new ManualClock()) },
  );
  const items: RunStreamItem[] = [];
  for (;;) {
    const next = await generator.next();
    if (next.done) return { items, outcome: next.value };
    items.push(next.value);
  }
}

function collectRuntime(
  provider: ModelProvider,
  model: LanguageModel,
  modelCallIdleTimeoutMs?: number,
  hookFactories: Array<(models: RuntimeModelRegistry) => Hook> = [],
): Promise<RunStreamItem[]> {
  const context = RunContext.create();
  const models = RuntimeModelRegistry.attach(context);
  models.register(provider, model);
  const observability = new ModelCallObservabilityHookFactory({
    emitAsync: jest.fn().mockResolvedValue([]),
  } as unknown as EventEmitter2).create({
    userId: '223e4567-e89b-12d3-a456-426614174000',
    orgId: '323e4567-e89b-12d3-a456-426614174000',
    models,
  });
  return collect(
    run({
      instructions: 'Answer the user.',
      model: provider,
      messages: [{ role: 'user', content: [{ type: 'text', text: 'Hello.' }] }],
      context,
      hooks: [observability, ...hookFactories.map((create) => create(models))],
      retry: { maxRetries: 0 },
      ...(modelCallIdleTimeoutMs !== undefined && {
        modelCallIdleTimeoutMs,
      }),
    }),
    createLoggerMock(),
    models,
  );
}

const usagePrincipal = {
  userId: '77777777-7777-4777-8777-777777777777' as UUID,
  orgId: '88888888-8888-4888-8888-888888888888' as UUID,
};

const usageBilling = {
  organizationId: usagePrincipal.orgId,
  attribution: Attribution.user(usagePrincipal.userId),
  category: UsageCategory.CHAT,
};

function usageHook(models: RuntimeModelRegistry): Hook {
  return new UsageHookFactory(aPaidCallFixture().recordPaidCall).create({
    billing: usageBilling,
    mode: null,
    resolveModel: models.resolve,
  });
}

describe('adaptRunEventsToStream', () => {
  it('returns the aborted terminal outcome without mapping it to an error', async () => {
    const result = await collectWithOutcome(
      eventsFrom([
        { type: 'run_start', maxIterations: 20 },
        { type: 'run_end', status: 'aborted', usage: {} },
      ]),
    );

    expect(result).toEqual({ items: [], outcome: 'aborted' });
  });

  it('accumulates text deltas into a growing assistant message with a stable id', async () => {
    const items = await collect(
      eventsFrom([
        { type: 'run_start', maxIterations: 20 },
        { type: 'text_delta', delta: 'Hel' },
        { type: 'text_delta', delta: 'lo' },
        {
          type: 'assistant_message',
          message: {
            role: 'assistant',
            content: [{ type: 'text', text: 'Hello' }],
          },
          usage: { inputTokens: 1, outputTokens: 1 },
        },
        { type: 'run_end', status: 'completed', usage: {} },
      ]),
    );

    expect(items).toHaveLength(3);
    const [tick1, tick2, final] = items as AssistantMessage[];
    expect((tick1.content[0] as TextMessageContent).text).toBe('Hel');
    expect((tick2.content[0] as TextMessageContent).text).toBe('Hello');
    // streamed ticks and the authoritative message share one id
    expect(tick1.id).toBe(tick2.id);
    expect(final.id).toBe(tick1.id);
    expect((final.content[0] as TextMessageContent).text).toBe('Hello');
  });

  it('streams growing tool-only messages while split arguments arrive', async () => {
    const items = await collect(
      eventsFrom([
        {
          type: 'tool_call_snapshot',
          toolCall: {
            index: 0,
            id: 'c1',
            name: 'search',
            argumentsJson: '{"query":',
            input: null,
            status: 'streaming',
          },
        },
        {
          type: 'tool_call_snapshot',
          toolCall: {
            index: 0,
            id: 'c1',
            name: 'search',
            argumentsJson: '{"query":"budget"}',
            input: null,
            status: 'streaming',
          },
        },
        {
          type: 'assistant_message',
          message: {
            role: 'assistant',
            content: [
              {
                type: 'tool_use',
                id: 'c1',
                name: 'search',
                input: { query: 'budget' },
              },
            ],
          },
        },
        { type: 'run_end', status: 'completed', usage: {} },
      ]),
    );

    const [partial, complete, final] = items as AssistantMessage[];
    expect(items).toHaveLength(3);
    expect(partial.id).toBe(complete.id);
    expect(final.id).toBe(partial.id);
    expect((partial.content[0] as ToolUseMessageContent).params).toEqual({});
    expect((partial.content[0] as ToolUseMessageContent).stream).toEqual({
      status: 'streaming',
      argumentsJson: '{"query":',
    });
    expect((complete.content[0] as ToolUseMessageContent).params).toEqual({});
    expect((complete.content[0] as ToolUseMessageContent).stream).toEqual({
      status: 'streaming',
      argumentsJson: '{"query":"budget"}',
    });
    expect((final.content[0] as ToolUseMessageContent).params).toEqual({
      query: 'budget',
    });
    expect((final.content[0] as ToolUseMessageContent).stream).toBeUndefined();
  });

  it('keeps an invalid terminal tool call visible beside finalized text', async () => {
    const items = await collect(
      eventsFrom([
        { type: 'text_delta', delta: 'I will search for that.' },
        {
          type: 'tool_call_snapshot',
          toolCall: {
            index: 0,
            id: 'c1',
            name: 'internet_search',
            argumentsJson: '{"query":',
            input: null,
            status: 'streaming',
          },
        },
        {
          type: 'tool_call_snapshot',
          toolCall: {
            index: 0,
            id: 'c1',
            name: 'internet_search',
            argumentsJson: '{"query":',
            input: null,
            status: 'invalid',
          },
        },
        {
          type: 'assistant_message',
          message: {
            role: 'assistant',
            content: [{ type: 'text', text: 'I will search for that.' }],
          },
        },
        { type: 'run_end', status: 'completed', usage: {} },
      ]),
    );

    const final = items.at(-1) as AssistantMessage;
    const invalidCall = final.content.find(
      (content) => content instanceof ToolUseMessageContent,
    ) as ToolUseMessageContent;
    expect(invalidCall.stream).toEqual({
      status: 'invalid',
      argumentsJson: '{"query":',
    });
  });

  it('accumulates concurrent tool calls independently in index order', async () => {
    const items = await collect(
      eventsFrom([
        {
          type: 'tool_call_snapshot',
          toolCall: {
            index: 1,
            id: 'c2',
            name: 'lookup',
            argumentsJson: '{"id":2}',
            input: { id: 2 },
            status: 'streaming',
          },
        },
        {
          type: 'tool_call_snapshot',
          toolCall: {
            index: 0,
            id: 'c1',
            name: 'search',
            argumentsJson: '{"query":"one"}',
            input: { query: 'one' },
            status: 'streaming',
          },
        },
        { type: 'run_end', status: 'completed', usage: {} },
      ]),
    );

    const latest = items.at(-1) as AssistantMessage;
    const calls = latest.content as ToolUseMessageContent[];
    expect(calls.map((call) => call.id)).toEqual(['c1', 'c2']);
    expect(calls.map((call) => call.params)).toEqual([
      { query: 'one' },
      { id: 2 },
    ]);
  });

  describe('started tool calls', () => {
    const started = (index: number, id: string, name: string) =>
      ({
        type: 'tool_call_started',
        toolCall: { index, id, name },
      }) as const;

    const toolCalls = (message: RunStreamItem) =>
      (message as AssistantMessage).content.filter(
        (content) => content instanceof ToolUseMessageContent,
      );

    it('streams a named call as a placeholder before its arguments are revealed', async () => {
      const items = await collect(
        eventsFrom([
          started(0, 'c1', 'create_document'),
          { type: 'run_end', status: 'aborted', usage: {} },
        ]),
      );

      expect(items).toHaveLength(1);
      const [placeholder] = toolCalls(items[0]);
      expect(placeholder).toMatchObject({
        id: 'c1',
        name: 'create_document',
        params: {},
        stream: { status: 'streaming', argumentsJson: '' },
      });
    });

    it('replaces the placeholder with the revealed snapshot of the same call', async () => {
      const items = await collect(
        eventsFrom([
          started(0, 'c1', 'create_document'),
          started(1, 'c2', 'internet_search'),
          {
            type: 'tool_call_snapshot',
            toolCall: {
              index: 0,
              id: 'c1',
              name: 'create_document',
              argumentsJson: '{"title":"Bericht"}',
              input: null,
              status: 'streaming',
            },
          },
          { type: 'run_end', status: 'aborted', usage: {} },
        ]),
      );

      const latest = toolCalls(items.at(-1)!);
      expect(latest.map((call) => call.stream)).toEqual([
        { status: 'streaming', argumentsJson: '{"title":"Bericht"}' },
        { status: 'streaming', argumentsJson: '' },
      ]);
    });

    it('drops the placeholders of a rejected attempt once its retry produces output', async () => {
      const items = await collect(
        eventsFrom([
          started(0, 'c_bad', 'create_document'),
          {
            type: 'text_delta',
            delta: 'Ich kann das Dokument nicht erstellen.',
          },
          {
            type: 'assistant_message',
            message: {
              role: 'assistant',
              content: [
                {
                  type: 'text',
                  text: 'Ich kann das Dokument nicht erstellen.',
                },
              ],
            },
          },
          { type: 'run_end', status: 'completed', usage: {} },
        ]),
      );

      expect(items).toHaveLength(3);
      expect(toolCalls(items[0])).toHaveLength(1);
      expect(toolCalls(items[1])).toEqual([]);
      expect(toolCalls(items[2])).toEqual([]);
    });
  });

  it('maps a tool_result_message to a backend ToolResultMessage', async () => {
    const items = await collect(
      eventsFrom([
        {
          type: 'tool_result_message',
          endsRun: false,
          message: {
            role: 'tool_result',
            content: [
              {
                type: 'tool_result',
                toolCallId: 'c1',
                toolName: 'search',
                result: 'done',
              },
            ],
          },
        },
        { type: 'run_end', status: 'completed', usage: {} },
      ]),
    );

    expect(items).toHaveLength(1);
    expect(items[0]).toBeInstanceOf(ToolResultMessage);
  });

  it('maps a mask custom event to RunPiiMasksUpdate', async () => {
    const masks = [{ token: '{{pii:PERSON_1}}' }];
    const items = await collect(
      eventsFrom([
        { type: 'custom', name: THREAD_PII_MASKS_EVENT, data: masks },
        { type: 'custom', name: 'unrelated', data: {} },
        { type: 'run_end', status: 'completed', usage: {} },
      ]),
    );

    expect(items).toHaveLength(1);
    expect(items[0]).toBeInstanceOf(RunPiiMasksUpdate);
    expect((items[0] as RunPiiMasksUpdate).masks).toBe(masks);
  });

  describe('compaction events', () => {
    const compaction = {
      summary: '{{pii:PERSON_1}} fragt nach einem Termin.',
      lastCompactedMessageId: '0b7e5a3c-55c1-4f53-9b1e-0c5d3f0f6a11' as UUID,
    };
    const compactionEvents: RunEventPayload[] = [
      { type: 'custom', name: COMPACTION_STARTED_EVENT, data: {} },
      { type: 'custom', name: COMPACTION_FINISHED_EVENT, data: compaction },
      { type: 'run_end', status: 'completed', usage: {} },
    ];

    async function adapt(
      persistCompaction: jest.Mock,
      logger = createLoggerMock(),
      events = compactionEvents,
    ) {
      const generator = adaptRunEventsToStream(
        eventsFrom(events),
        threadId,
        logger,
        {
          throttle: new SnapshotThrottle(new ManualClock()),
          persistCompaction,
        },
      );
      const items: RunStreamItem[] = [];
      for (;;) {
        const next = await generator.next();
        if (next.done) return { items, outcome: next.value };
        items.push(next.value);
      }
    }

    it('stores a finished compaction without sending its summary to the client', async () => {
      const persistCompaction = jest.fn().mockResolvedValue(undefined);

      const { items } = await adapt(persistCompaction);

      expect(persistCompaction).toHaveBeenCalledWith(compaction);
      expect(items).toEqual([
        new RunCompactionStatus('started'),
        new RunCompactionStatus('ended'),
      ]);
      expect(JSON.stringify(items)).not.toContain('Termin');
    });

    it('ends the compacting status when the compaction fails', async () => {
      const { items } = await adapt(jest.fn(), createLoggerMock(), [
        { type: 'custom', name: COMPACTION_STARTED_EVENT, data: {} },
        { type: 'custom', name: COMPACTION_FAILED_EVENT, data: {} },
        { type: 'run_end', status: 'completed', usage: {} },
      ]);

      expect(items).toEqual([
        new RunCompactionStatus('started'),
        new RunCompactionStatus('ended'),
      ]);
    });

    it('completes the run when the compaction cannot be stored', async () => {
      const logger = createLoggerMock();

      const { outcome } = await adapt(
        jest.fn().mockRejectedValue(new Error('cut message deleted')),
        logger,
      );

      expect(outcome).toBe('completed');
      expect(logger.warn).toHaveBeenCalled();
    });
  });

  it('throws RunMaxIterationsReachedError only after draining the stream', async () => {
    const seen: string[] = [];
    async function* events(): AsyncIterable<RunEvent> {
      yield stamp({
        type: 'error',
        code: 'MAX_ITERATIONS_REACHED',
        message: 'too many',
        details: { maxIterations: 7 },
      });
      seen.push('after-error');
      yield stamp({ type: 'run_end', status: 'max_iterations', usage: {} });
      seen.push('after-run-end');
    }

    await expect(collect(events())).rejects.toBeInstanceOf(
      RunMaxIterationsReachedError,
    );
    // the generator was fully drained before the error surfaced
    expect(seen).toEqual(['after-error', 'after-run-end']);
  });

  it('maps the usage hook through the specialized accounting error', async () => {
    const logger = createLoggerMock();
    const result = collect(
      eventsFrom([
        {
          type: 'error',
          code: 'HOOK_FAILED',
          message:
            "Hook 'ayunis-usage' failed in afterModelCall: Paid model call completed without reporting usage",
          details: {
            hookName: 'ayunis-usage',
            phase: 'afterModelCall',
            underlyingError: { code: 'PROVIDER_FAILED' },
          },
          providerFailure: { kind: 'server', stage: 'stream_consumption' },
          modelCall: {
            modelCallId: 'call-2',
            runId: 'run-1',
            turn: 2,
            callSequence: 1,
            trigger: 'initial',
            provider: 'anthropic:claude-sonnet-4-5',
          },
        },
        { type: 'run_end', status: 'error', usage: {} },
      ]),
      logger,
    );

    const diagnostics = {
      hookName: 'ayunis-usage',
      phase: 'afterModelCall',
      underlyingErrorCode: 'PROVIDER_FAILED',
      modelCallId: 'call-2',
      modelTurn: 2,
      callSequence: 1,
      trigger: 'initial',
      provider: 'anthropic:claude-sonnet-4-5',
      providerFailureKind: 'server',
      providerFailureStage: 'stream_consumption',
    };
    await expect(result).rejects.toMatchObject<
      Partial<RunExecutionFailedError>
    >({
      message: 'Run execution failed: Agent runtime failed',
      metadata: diagnostics,
    });
    await expect(result).rejects.toBeInstanceOf(RunUsageAccountingFailedError);
    expect(logger.error).toHaveBeenCalledWith(
      {
        execution_path: 'agent_runtime',
        ...diagnostics,
        message:
          "Hook 'ayunis-usage' failed in afterModelCall: Paid model call completed without reporting usage",
      },
      'Run usage accounting failed',
    );
  });

  it('keeps the provider classification when usage accounting fails on top of a provider failure', async () => {
    const logger = createLoggerMock();
    const result = collect(
      eventsFrom([
        {
          type: 'error',
          code: 'HOOK_FAILED',
          message:
            "Hook 'ayunis-usage' failed in afterModelCall: Paid model call completed without reporting usage",
          details: {
            hookName: 'ayunis-usage',
            phase: 'afterModelCall',
            underlyingError: {
              code: 'PROVIDER_FAILED',
              message: 'Model stream went quiet',
              details: {
                providerFailure: {
                  kind: 'timeout',
                  stage: 'stream_consumption',
                  idleTimeoutMs: 90_000,
                },
              },
            },
          },
          providerFailure: {
            kind: 'timeout',
            stage: 'stream_consumption',
            idleTimeoutMs: 90_000,
          },
          modelCall: {
            modelCallId: 'call-3',
            runId: 'run-1',
            turn: 1,
            callSequence: 1,
            trigger: 'initial',
            provider: 'mistral:mistral-large-4',
          },
        },
        { type: 'run_end', status: 'error', usage: {} },
      ]),
      logger,
      runtimeModels('mistral:mistral-large-4', {
        name: 'mistral-large-4',
        provider: 'mistral',
      } as LanguageModel),
    );

    await expect(result).rejects.toMatchObject({
      code: 'INFERENCE_TIMEOUT',
      statusCode: 504,
      message: 'Provider stream produced no data for 90000ms',
      metadata: expect.objectContaining({
        provider: 'mistral',
        modelId: 'mistral-large-4',
        failureStage: 'stream_consumption',
      }),
      constructor: InferenceStreamStalledError,
      cause: expect.objectContaining({
        constructor: RunUsageAccountingFailedError,
        metadata: expect.objectContaining({
          modelTurn: 1,
          modelCallId: 'call-3',
        }),
      }),
    });
    expect(logger.error).toHaveBeenCalledWith(
      expect.objectContaining({
        execution_path: 'agent_runtime',
        hookName: 'ayunis-usage',
        modelCallId: 'call-3',
        providerFailureKind: 'timeout',
        providerFailureStage: 'stream_consumption',
      }),
      'Run usage accounting failed',
    );
  });

  it('reports a paid stream that stalled after visible output as INFERENCE_TIMEOUT through the real usage hook', async () => {
    const provider: ModelProvider = {
      name: 'mistral:mistral-large-4',
      async *stream(request) {
        yield { textDelta: 'Der Antrag' };
        await new Promise<void>((resolve) => {
          request.signal?.addEventListener('abort', () => resolve(), {
            once: true,
          });
        });
      },
    };

    const result = collectRuntime(
      provider,
      {
        name: 'mistral-large-4',
        provider: 'mistral',
        inputTokenCost: 2,
        outputTokenCost: 6,
        consumesCredits: true,
      } as LanguageModel,
      10,
      [usageHook],
    );

    await expect(result).rejects.toMatchObject({
      code: 'INFERENCE_TIMEOUT',
      statusCode: 504,
      metadata: expect.objectContaining({
        provider: 'mistral',
        modelId: 'mistral-large-4',
        failureStage: 'stream_consumption',
      }),
    });
  });

  it('keeps the accounting error when the provider failure cannot be classified without a model registry', async () => {
    const result = collect(
      eventsFrom([
        {
          type: 'error',
          code: 'HOOK_FAILED',
          message:
            "Hook 'ayunis-usage' failed in afterModelCall: Paid model call completed without reporting usage",
          details: { hookName: 'ayunis-usage', phase: 'afterModelCall' },
          providerFailure: { kind: 'timeout', stage: 'stream_consumption' },
          modelCall: {
            modelCallId: 'call-3',
            runId: 'run-1',
            turn: 1,
            callSequence: 1,
            trigger: 'initial',
            provider: 'mistral:mistral-large-4',
          },
        },
        { type: 'run_end', status: 'error', usage: {} },
      ]),
    );

    await expect(result).rejects.toBeInstanceOf(RunUsageAccountingFailedError);
  });

  it.each([
    ['empty', 'model returned an empty response'],
    ['no_final_answer', 'model returned no answer'],
    ['refusal', 'model refused the response'],
    ['pause_turn', 'model paused the response; continuation is not supported'],
  ] as const)(
    'maps a terminal %s rejection to a classified inference failure regardless of its wording',
    async (modelCallRejection, reason) => {
      const logger = createLoggerMock();
      const result = collect(
        eventsFrom([
          {
            type: 'error',
            code: 'PROVIDER_FAILED',
            message: 'The model call was rejected.',
            modelCallRejection,
            modelCall: {
              modelCallId: 'call-4',
              runId: 'run-1',
              turn: 1,
              callSequence: 4,
              trigger: 'empty_recovery',
              provider: 'bedrock:eu.anthropic.claude-opus-5-5',
            },
          },
          { type: 'run_end', status: 'error', usage: {} },
        ]),
        logger,
        runtimeModels('bedrock:eu.anthropic.claude-opus-5-5', {
          name: 'claude-opus-5-5',
          provider: 'bedrock',
        } as LanguageModel),
      );

      await expect(result).rejects.toMatchObject({
        code: 'INFERENCE_FAILED',
        message: `Inference failed: ${reason}`,
        metadata: {
          provider: 'bedrock',
          modelId: 'claude-opus-5-5',
          modelCallId: 'call-4',
          trigger: 'empty_recovery',
          callSequence: 4,
        },
        constructor: InferenceFailedError,
      });
      expect(logger.error).not.toHaveBeenCalledWith(
        expect.anything(),
        'Agent runtime failed',
      );
    },
  );

  it('maps an exhausted output limit to an expected client error regardless of its wording', async () => {
    const result = collect(
      eventsFrom([
        {
          type: 'error',
          code: 'PROVIDER_FAILED',
          message:
            'Model provider exhausted the output token limit without an answer.',
          modelCallRejection: 'output_limit',
          modelCall: {
            modelCallId: 'call-1',
            runId: 'run-1',
            turn: 1,
            callSequence: 1,
            trigger: 'initial',
            provider: 'bedrock:eu.anthropic.claude-opus-5-5',
          },
        },
        { type: 'run_end', status: 'error', usage: {} },
      ]),
      createLoggerMock(),
      runtimeModels('bedrock:eu.anthropic.claude-opus-5-5', {
        name: 'claude-opus-5-5',
        provider: 'bedrock',
      } as LanguageModel),
    );

    await expect(result).rejects.toMatchObject({
      code: 'INFERENCE_OUTPUT_LIMIT',
      statusCode: 400,
      metadata: {
        provider: 'bedrock',
        modelId: 'claude-opus-5-5',
        modelCallId: 'call-1',
        completionRejection: 'output_limit',
        modelTurn: 1,
      },
      constructor: InferenceOutputLimitError,
    });
  });

  it('classifies an empty terminal response from the real runtime', async () => {
    const provider: ModelProvider = {
      name: 'bedrock:eu.anthropic.claude-opus-5-5',
      async *stream() {
        yield { usage: { inputTokens: 900, outputTokens: 6_000 } };
        yield { finishReason: null };
      },
    };

    const error: unknown = await collectRuntime(provider, {
      name: 'claude-opus-5-5',
      provider: 'bedrock',
    } as LanguageModel).catch((caught: unknown) => caught);

    expect(error).toBeInstanceOf(InferenceFailedError);
    expect(error).toMatchObject({
      message: 'Inference failed: model returned an empty response',
      metadata: expect.objectContaining({
        provider: 'bedrock',
        modelId: 'claude-opus-5-5',
        trigger: 'initial',
      }),
    });
  });

  it.each([
    ['length', 'output_limit', 'INFERENCE_OUTPUT_LIMIT'],
    ['refusal', 'refusal', 'INFERENCE_FAILED'],
    ['pause_turn', 'pause_turn', 'INFERENCE_FAILED'],
  ] as const)(
    'accounts a terminal %s before surfacing its classified failure',
    async (finishReason, reason, code) => {
      const paidCalls = aPaidCallFixture();
      const collectCritical = paidCalls.usage;
      const observed: string[] = [];
      const model = {
        name: 'claude-opus-5-5',
        provider: 'bedrock',
      } as LanguageModel;
      const provider: ModelProvider = {
        name: 'bedrock:eu.anthropic.claude-opus-5-5',
        async *stream() {
          yield {
            usage: {
              inputTokens: 2,
              cacheReadInputTokens: 39915,
              outputTokens: 32000,
            },
          };
          yield { finishReason };
        },
      };
      await expect(
        collectRuntime(provider, model, undefined, [
          (models) =>
            new UsageHookFactory(paidCalls.recordPaidCall).create({
              billing: usageBilling,
              mode: null,
              resolveModel: models.resolve,
            }),
          () => ({
            name: 'record-outcome',
            afterModelCall: (ctx) => {
              expect(collectCritical).toHaveBeenCalledTimes(1);
              if (ctx.outcome.type === 'rejected')
                observed.push(ctx.outcome.reason);
            },
          }),
        ]),
      ).rejects.toMatchObject({ code });
      expect(observed).toEqual([reason]);
      expect(collectCritical).toHaveBeenCalledWith(
        expect.objectContaining({
          consumption: expect.objectContaining({
            inputTokens: 39917,
            outputTokens: 32000,
          }) as unknown,
          executionPath: 'agent_runtime',
        }),
      );
    },
  );

  it('surfaces a critical hook failure with its execution path', async () => {
    const logger = createLoggerMock();
    const result = collect(
      eventsFrom([
        {
          type: 'error',
          code: 'HOOK_FAILED',
          message:
            "Hook 'ayunis-persistence' failed in afterModelTurn: database unavailable",
          details: {
            hookName: 'ayunis-persistence',
            phase: 'afterModelTurn',
            originalOutcome: 'accepted',
            underlyingError: { code: 'USAGE_PERSISTENCE_FAILED' },
          },
        },
        { type: 'run_end', status: 'error', usage: {} },
      ]),
      logger,
    );

    await expect(result).rejects.toMatchObject<
      Partial<RunExecutionFailedError>
    >({
      code: 'RUN_EXECUTION_FAILED',
      metadata: {
        hookName: 'ayunis-persistence',
        phase: 'afterModelTurn',
        originalOutcome: 'accepted',
        underlyingErrorCode: 'USAGE_PERSISTENCE_FAILED',
      },
    });
    expect(logger.error).toHaveBeenCalledWith(
      expect.objectContaining({ execution_path: 'agent_runtime' }),
      'Critical agent runtime hook failed',
    );
  });

  it('surfaces a critical finalization failure with its execution path', async () => {
    const logger = createLoggerMock();
    const result = collect(
      eventsFrom([
        {
          type: 'error',
          code: 'MAX_ITERATIONS_REACHED',
          message: 'too many',
          details: { maxIterations: 7 },
        },
        {
          type: 'finalization_error',
          hookName: 'ayunis-persistence',
          message: 'database unavailable',
          critical: true,
          outcome: 'max_iterations',
        },
        { type: 'run_end', status: 'max_iterations', usage: {} },
      ]),
    );

    await expect(result).rejects.toMatchObject<
      Partial<RunExecutionFailedError>
    >({
      code: 'RUN_EXECUTION_FAILED',
      metadata: {
        hookName: 'ayunis-persistence',
        phase: 'runEnd',
        originalOutcome: 'max_iterations',
      },
    });
    expect(logger.error).toHaveBeenCalledWith(
      expect.objectContaining({ execution_path: 'agent_runtime' }),
      'Critical agent runtime finalization hook failed',
    );
  });

  it('preserves the max outcome for a best-effort finalization failure', async () => {
    await expect(
      collect(
        eventsFrom([
          {
            type: 'error',
            code: 'MAX_ITERATIONS_REACHED',
            message: 'too many',
            details: { maxIterations: 7 },
          },
          {
            type: 'finalization_error',
            hookName: 'telemetry',
            message: 'collector unavailable',
            critical: false,
            outcome: 'max_iterations',
          },
          { type: 'run_end', status: 'max_iterations', usage: {} },
        ]),
      ),
    ).rejects.toBeInstanceOf(RunMaxIterationsReachedError);
  });

  it.each([
    ['CREDIT_BUDGET_EXCEEDED', CreditBudgetExceededError],
    ['USER_CREDIT_LIMIT_EXCEEDED', UserCreditLimitExceededError],
    ['TEAM_CREDIT_LIMIT_EXCEEDED', TeamCreditLimitExceededError],
    ['API_KEY_CREDIT_LIMIT_EXCEEDED', ApiKeyCreditLimitExceededError],
    ['TRIAL_CREDITS_EXHAUSTED', TrialCreditsExhaustedError],
    ['NO_ACTIVE_SUBSCRIPTION', NoActiveSubscriptionError],
  ])('preserves %s through the runtime boundary', async (code, ErrorType) => {
    const metadata = { creditsUsed: 105, limit: 100, modelTurn: 2 };

    await expect(
      collect(
        eventsFrom([
          {
            type: 'error',
            code,
            message: 'Monthly credit limit reached',
            details: metadata,
          },
          { type: 'run_end', status: 'error', usage: {} },
        ]),
      ),
    ).rejects.toMatchObject({
      code,
      metadata,
      constructor: ErrorType,
    });
  });

  it('ends a run stopped by the fair-use ceiling with the time it is available again', async () => {
    const metadata = {
      availableAt: '2026-12-16T14:30:00.000Z',
      window: 'short',
      modelTurn: 3,
    };

    await expect(
      collect(
        eventsFrom([
          {
            type: 'error',
            code: 'FAIR_USE_LIMIT_REACHED',
            message: 'Fair use limit reached.',
            details: metadata,
          },
          { type: 'run_end', status: 'error', usage: {} },
        ]),
      ),
    ).rejects.toMatchObject({
      code: 'FAIR_USE_LIMIT_REACHED',
      statusCode: 429,
      metadata,
      constructor: FairUseLimitReachedError,
    });
  });

  it('maps other error events to a client-safe run error', async () => {
    const logger = createLoggerMock();
    const details = { provider: 'test-provider', statusCode: 503 };

    await expect(
      collect(
        eventsFrom([
          {
            type: 'error',
            code: 'PROVIDER_FAILED',
            message: 'upstream exposed internal provider details',
            details,
          },
          { type: 'run_end', status: 'error', usage: {} },
        ]),
      ),
    ).rejects.toMatchObject<Partial<RunExecutionFailedError>>({
      message: 'Run execution failed: Agent runtime failed',
      metadata: { runtimeErrorCode: 'PROVIDER_FAILED' },
    });
    expect(logger.error).toHaveBeenCalledWith(
      {
        code: 'PROVIDER_FAILED',
        message: 'upstream exposed internal provider details',
        details,
      },
      'Agent runtime failed',
    );
  });

  it.each([
    [
      'connection',
      {
        kind: 'connection' as const,
        stage: 'stream_establishment' as const,
        transportCode: 'ECONNREFUSED',
        host: 'api.anthropic.com',
      },
      ProviderConnectionError,
      'PROVIDER_UNAVAILABLE_CONNECTION_ANTHROPIC',
    ],
    [
      'provider timeout',
      {
        kind: 'timeout' as const,
        stage: 'stream_consumption' as const,
        timeoutSource: 'whole_stream' as const,
      },
      ProviderTimeoutError,
      'PROVIDER_UNAVAILABLE_TIMEOUT_ANTHROPIC',
    ],
    [
      'server failure',
      {
        kind: 'server' as const,
        stage: 'stream_establishment' as const,
        upstreamStatus: 503,
        upstreamRequestId: 'req_anthropic_503',
      },
      ProviderServerError,
      'PROVIDER_UNAVAILABLE_SERVER_ANTHROPIC',
    ],
    [
      'rate limit',
      {
        kind: 'rate_limit' as const,
        stage: 'stream_establishment' as const,
        upstreamStatus: 429,
        upstreamRequestId: 'req_anthropic_429',
        retryAfterMs: 12_000,
      },
      ProviderRequestRejectedError,
      'PROVIDER_UNAVAILABLE_REJECTED_ANTHROPIC',
    ],
  ])(
    'maps a portable %s using actual backend model metadata',
    async (_label, providerFailure, ErrorType, code) => {
      const facts: ProviderFailureFacts = providerFailure;
      const models = runtimeModels();
      const result = collect(
        eventsFrom([
          {
            type: 'error',
            code: 'PROVIDER_FAILED',
            message: 'Model provider request failed',
            modelCall: {
              modelCallId: 'call-1',
              runId: 'run-1',
              turn: 1,
              callSequence: 1,
              trigger: 'initial',
              provider: 'anthropic:claude-sonnet-4-5',
            },
            providerFailure: facts,
          },
          { type: 'run_end', status: 'error', usage: {} },
        ]),
        createLoggerMock(),
        models,
      );

      const error: unknown = await result.catch((caught: unknown) => caught);
      expect(error).toBeInstanceOf(ErrorType);
      expect(error).toMatchObject({
        code,
        metadata: expect.objectContaining({
          provider: 'anthropic',
          modelId: 'claude-sonnet-4-5',
          failureStage: facts.stage,
          ...(facts.upstreamStatus !== undefined && {
            upstreamStatus: facts.upstreamStatus,
          }),
          ...(facts.upstreamRequestId && {
            upstreamRequestId: facts.upstreamRequestId,
          }),
          ...(facts.retryAfterMs !== undefined && {
            retryAfterMs: facts.retryAfterMs,
          }),
        }),
      });
    },
  );

  it('classifies an Azure rate limit retained in the terminal provider cause', async () => {
    const provider: ModelProvider = {
      name: 'azure:gpt-5.2',
      stream() {
        throw new ModelProviderError({
          kind: 'unknown',
          stage: 'stream_consumption',
          retryAfterMs: 4_500,
          cause: Object.assign(new Error('sensitive Azure response'), {
            code: 'rate_limit_exceeded',
            type: 'too_many_requests',
          }),
        });
      },
    };

    const error: unknown = await collectRuntime(provider, {
      name: 'gpt-5.2',
      provider: 'azure',
    } as LanguageModel).catch((caught: unknown) => caught);

    expect(error).toBeInstanceOf(ProviderRequestRejectedError);
    expect(error).toMatchObject({
      code: 'PROVIDER_UNAVAILABLE_REJECTED_AZURE',
      metadata: expect.objectContaining({
        provider: 'azure',
        modelId: 'gpt-5.2',
        failureStage: 'stream_consumption',
        upstreamStatus: 429,
        retryAfterMs: 4_500,
        upstreamCode: 'rate_limit_exceeded',
        upstreamType: 'too_many_requests',
      }),
    });
    expect(JSON.stringify(error)).not.toContain('sensitive Azure response');
  });

  it('keeps safe diagnostics for an unknown terminal provider failure', async () => {
    const provider: ModelProvider = {
      name: 'azure:gpt-5.2',
      stream() {
        throw new ModelProviderError({
          kind: 'unknown',
          stage: 'stream_consumption',
          cause: Object.assign(new Error('sensitive provider response'), {
            code: 'unexpected_provider_condition',
            type: 'upstream_error',
            cause: Object.assign(new Error('nested transport response'), {
              code: 'ERR_NESTED_TRANSPORT',
            }),
          }),
        });
      },
    };

    const error: unknown = await collectRuntime(provider, {
      name: 'gpt-5.2',
      provider: 'azure',
    } as LanguageModel).catch((caught: unknown) => caught);

    expect(error).toBeInstanceOf(InferenceFailedError);
    expect(error).toMatchObject({
      code: 'INFERENCE_FAILED',
      metadata: expect.objectContaining({
        provider: 'azure',
        modelId: 'gpt-5.2',
        failureStage: 'stream_consumption',
        upstreamCode: 'unexpected_provider_condition',
        upstreamType: 'upstream_error',
      }),
    });
    expect(error).not.toHaveProperty('metadata.upstreamMessage');
    expect((error as InferenceFailedError).toClientResponse()).toEqual({
      code: 'INFERENCE_FAILED',
      message: 'Internal server error',
    });
  });

  it('keeps the upstream message out of the incident metadata of a portable rejection', async () => {
    const provider: ModelProvider = {
      name: 'azure:gpt-5.6-sol',
      stream() {
        throw new ModelProviderError({
          kind: 'rejection',
          stage: 'stream_establishment',
          upstreamStatus: 400,
          cause: Object.assign(
            new Error("400 Invalid value for 'input[3]':\n  unsupported item"),
            { status: 400, type: 'invalid_request_error', param: 'input' },
          ),
        });
      },
    };

    const error: unknown = await collectRuntime(provider, {
      name: 'gpt-5.6-sol',
      provider: 'azure',
    } as LanguageModel).catch((caught: unknown) => caught);

    expect(error).toBeInstanceOf(InferenceFailedError);
    expect(error).toMatchObject({
      metadata: expect.objectContaining({
        status: 400,
        upstreamType: 'invalid_request_error',
        upstreamParam: 'input',
      }),
    });
    expect(error).not.toHaveProperty('metadata.upstreamMessage');
    expect(
      JSON.stringify((error as InferenceFailedError).toClientResponse()),
    ).not.toContain('input[3]');
  });

  it('maps a full runtime idle stream timeout to INFERENCE_TIMEOUT', async () => {
    const provider: ModelProvider = {
      name: 'anthropic:claude-sonnet-4-5',
      async *stream(request) {
        yield {};
        await new Promise<void>((resolve) => {
          request.signal?.addEventListener('abort', () => resolve(), {
            once: true,
          });
        });
      },
    };

    const result = collectRuntime(
      provider,
      {
        name: 'claude-sonnet-4-5',
        provider: 'anthropic',
      } as LanguageModel,
      10,
    );

    await expect(result).rejects.toMatchObject({
      code: 'INFERENCE_TIMEOUT',
      statusCode: 504,
      metadata: expect.objectContaining({
        provider: 'anthropic',
        modelId: 'claude-sonnet-4-5',
        failureStage: 'stream_consumption',
      }),
      constructor: InferenceStreamStalledError,
    });
  });

  it('preserves a runtime-owned idle stall as InferenceStreamStalledError regardless of its wording', async () => {
    const result = collect(
      eventsFrom([
        {
          type: 'error',
          code: 'PROVIDER_FAILED',
          message: 'Model stream went quiet',
          modelCall: {
            modelCallId: 'call-stalled',
            runId: 'run-1',
            turn: 1,
            callSequence: 1,
            trigger: 'initial',
            provider: 'anthropic:claude-sonnet-4-5',
          },
          providerFailure: {
            kind: 'timeout',
            stage: 'stream_consumption',
            idleTimeoutMs: DEFAULT_MODEL_CALL_IDLE_TIMEOUT_MS,
          },
        },
        { type: 'run_end', status: 'error', usage: {} },
      ]),
      createLoggerMock(),
      runtimeModels(),
    );

    await expect(result).rejects.toMatchObject({
      code: 'INFERENCE_TIMEOUT',
      statusCode: 504,
      message: `Provider stream produced no data for ${DEFAULT_MODEL_CALL_IDLE_TIMEOUT_MS}ms`,
      constructor: InferenceStreamStalledError,
    });
  });

  it.each([
    ['image_too_large', InferenceImageTooLargeError],
    ['context_length_exceeded', RunContextBudgetExceededError],
  ] as const)(
    'maps portable %s without stored observability errors',
    async (rejectionReason, errorClass) => {
      await expect(
        collectProviderFailure(
          new ModelProviderError({
            kind: 'rejection',
            stage: 'stream_establishment',
            upstreamStatus: 400,
            rejectionReason,
            cause: new Error('400 provider wording'),
          }),
        ),
      ).rejects.toBeInstanceOf(errorClass);
    },
  );

  it('keeps context-length wording without a provider reason in the inference-failed family', async () => {
    await expect(
      collectProviderFailure(
        new ModelProviderError({
          kind: 'rejection',
          stage: 'stream_establishment',
          upstreamStatus: 400,
          cause: new Error('This model maximum context length is 32768 tokens'),
        }),
      ),
    ).rejects.toBeInstanceOf(InferenceFailedError);
  });

  it('keeps a rate limit mentioning tokens in the rate-limit family', async () => {
    await expect(
      collectProviderFailure(
        new ModelProviderError({
          kind: 'rate_limit',
          stage: 'stream_establishment',
          upstreamStatus: 429,
          cause: new Error('Too many tokens per minute'),
        }),
      ),
    ).rejects.toBeInstanceOf(ProviderRequestRejectedError);
  });

  it('keeps an ordinary portable rejection in the inference-failed incident family', async () => {
    const result = collect(
      eventsFrom([
        {
          type: 'error',
          code: 'PROVIDER_FAILED',
          message: 'Model provider request failed',
          modelCall: {
            modelCallId: 'call-rejected',
            runId: 'run-1',
            turn: 1,
            callSequence: 1,
            trigger: 'initial',
            provider: 'anthropic:claude-sonnet-4-5',
          },
          providerFailure: {
            kind: 'rejection',
            stage: 'stream_establishment',
            upstreamStatus: 400,
            upstreamRequestId: 'req_anthropic_400',
          },
        },
        { type: 'run_end', status: 'error', usage: {} },
      ]),
      createLoggerMock(),
      runtimeModels(),
    );

    await expect(result).rejects.toMatchObject({
      code: 'INFERENCE_FAILED',
      metadata: expect.objectContaining({
        provider: 'anthropic',
        modelId: 'claude-sonnet-4-5',
        status: 400,
        upstreamRequestId: 'req_anthropic_400',
      }),
    });
  });

  it.each([
    [
      'provider connection error',
      'PROVIDER_UNAVAILABLE_CONNECTION_ANTHROPIC',
      {
        type: 'provider_connection',
        context: {
          provider: 'anthropic',
          modelId: 'claude-3-7-sonnet',
          underlyingCode: 'ECONNREFUSED',
          causeMessage: 'connect ECONNREFUSED',
        },
      },
      ProviderConnectionError,
      502,
      {
        provider: 'anthropic',
        modelId: 'claude-3-7-sonnet',
        underlyingCode: 'ECONNREFUSED',
      },
    ],
    [
      'provider timeout error',
      'PROVIDER_UNAVAILABLE_TIMEOUT_ANTHROPIC',
      {
        type: 'provider_timeout',
        context: {
          provider: 'anthropic',
          modelId: 'claude-3-7-sonnet',
          underlyingCode: 'ETIMEDOUT',
          failureStage: 'stream_establishment',
          timeoutSource: 'response_start',
        },
      },
      ProviderTimeoutError,
      504,
      {
        provider: 'anthropic',
        modelId: 'claude-3-7-sonnet',
        underlyingCode: 'ETIMEDOUT',
        failureStage: 'stream_establishment',
        timeoutSource: 'response_start',
      },
    ],
    [
      'provider server error',
      'PROVIDER_UNAVAILABLE_SERVER_ANTHROPIC',
      {
        type: 'provider_server',
        context: {
          provider: 'anthropic',
          modelId: 'claude-3-7-sonnet',
          upstreamStatus: 503,
        },
      },
      ProviderServerError,
      502,
      {
        provider: 'anthropic',
        modelId: 'claude-3-7-sonnet',
        upstreamStatus: 503,
      },
    ],
    [
      'provider request rejection',
      'PROVIDER_UNAVAILABLE_REJECTED_ANTHROPIC',
      {
        type: 'provider_rejected',
        context: {
          provider: 'anthropic',
          modelId: 'claude-3-7-sonnet',
          upstreamStatus: 429,
          retryAfterMs: 30_000,
        },
      },
      ProviderRequestRejectedError,
      502,
      {
        provider: 'anthropic',
        modelId: 'claude-3-7-sonnet',
        upstreamStatus: 429,
        retryAfterMs: 30_000,
      },
    ],
  ])(
    'reconstructs a classified %s',
    async (_label, code, hostError, ErrorType, statusCode, metadata) => {
      const result = collect(
        eventsFrom([
          {
            type: 'error',
            code,
            message: 'Serialized host error',
            details: { hostError },
          },
          { type: 'run_end', status: 'error', usage: {} },
        ]),
      );

      const error: unknown = await result.catch((caught: unknown) => caught);
      expect(error).toBeInstanceOf(ErrorType);
      expect(error).toMatchObject({ code, statusCode, metadata });
    },
  );

  describe('malformed tool calls', () => {
    const malformedEvent = (
      reason: string,
      modelCall?: Extract<RunEventPayload, { type: 'error' }>['modelCall'],
    ): RunEventPayload => ({
      type: 'error',
      code: 'MALFORMED_TOOL_CALL',
      message:
        'Model emitted a tool call whose arguments did not arrive intact',
      details: { toolNames: ['create_document'], reason },
      ...(modelCall ? { modelCall } : {}),
    });

    it('maps a tool call cut off at the output token limit to a client-visible 400 with the cause', async () => {
      // A retry of the same request cannot succeed and there is no server
      // defect, so the failure stays out of AppSignal error incidents and is
      // observable through the `Model call rejected` warn log (AYC-1315).
      const error: unknown = await collect(
        eventsFrom([
          malformedEvent('token_limit_reached', {
            modelCallId: 'call-truncated',
            runId: 'run-1',
            turn: 1,
            callSequence: 1,
            trigger: 'initial',
            provider: 'anthropic:claude-sonnet-4-5',
          }),
          { type: 'run_end', status: 'error', usage: {} },
        ]),
        createLoggerMock(),
        runtimeModels(),
      ).catch((caught: unknown) => caught);

      expect(error).toBeInstanceOf(InferenceMalformedToolCallError);
      expect(error).toMatchObject({
        code: 'INFERENCE_MALFORMED_TOOL_CALL',
        statusCode: 400,
        message:
          "Inference failed: model's tool call was cut off at the output token limit",
        metadata: {
          malformedReason: 'token_limit_reached',
          toolNames: ['create_document'],
          provider: 'anthropic',
          modelId: 'claude-sonnet-4-5',
        },
      });
      expect(
        (error as InferenceMalformedToolCallError).toClientResponse(),
      ).toEqual({
        code: 'INFERENCE_MALFORMED_TOOL_CALL',
        message:
          "Inference failed: model's tool call was cut off at the output token limit",
        metadata: {
          malformedReason: 'token_limit_reached',
          toolNames: ['create_document'],
          provider: 'anthropic',
          modelId: 'claude-sonnet-4-5',
        },
      });
    });

    it('names unparseable arguments as the cause without provider metadata when the model call is unknown', async () => {
      const error: unknown = await collect(
        eventsFrom([
          malformedEvent('unparseable_arguments'),
          { type: 'run_end', status: 'error', usage: {} },
        ]),
      ).catch((caught: unknown) => caught);

      expect(error).toBeInstanceOf(InferenceMalformedToolCallError);
      expect(error).toMatchObject({
        statusCode: 400,
        message:
          'Inference failed: model emitted unparseable tool call arguments',
        metadata: {
          malformedReason: 'unparseable_arguments',
          toolNames: ['create_document'],
        },
      });
      expect(error).not.toHaveProperty('metadata.provider');
      expect(error).not.toHaveProperty('metadata.modelId');
    });

    it('omits provider metadata when the model call names an unregistered provider', async () => {
      const error: unknown = await collect(
        eventsFrom([
          malformedEvent('tool_disabled_fallback', {
            modelCallId: 'call-fallback',
            runId: 'run-1',
            turn: 1,
            callSequence: 4,
            trigger: 'fallback',
            provider: 'azure:unknown-model',
          }),
          { type: 'run_end', status: 'error', usage: {} },
        ]),
        createLoggerMock(),
        runtimeModels(),
      ).catch((caught: unknown) => caught);

      expect(error).toBeInstanceOf(InferenceMalformedToolCallError);
      expect(error).toMatchObject({
        metadata: { malformedReason: 'tool_disabled_fallback' },
      });
      expect(error).not.toHaveProperty('metadata.provider');
    });

    it('keeps tool names only and never the arguments in the error metadata', async () => {
      const error: unknown = await collect(
        eventsFrom([
          {
            type: 'error',
            code: 'MALFORMED_TOOL_CALL',
            message:
              'Model emitted a tool call whose arguments did not arrive intact',
            details: {
              toolNames: ['create_document'],
              reason: 'unparseable_arguments',
              argumentsJson: '{"title":"Haushaltsplan"',
            },
          },
          { type: 'run_end', status: 'error', usage: {} },
        ]),
      ).catch((caught: unknown) => caught);

      expect(JSON.stringify(error)).not.toContain('Haushaltsplan');
    });
  });

  it('maps a repeatedly failing tool to the transcript-preserving run error', async () => {
    // Must be the RunToolRepeatedlyFailingError subclass — the runtime
    // use case skips transcript cleanup based on that type.
    await expect(
      collect(
        eventsFrom([
          {
            type: 'error',
            code: 'TOOL_REPEATEDLY_FAILING',
            message:
              "Tool 'create_document' failed 3 consecutive times with the same error",
            details: { toolName: 'create_document', failureCount: 3 },
          },
          { type: 'run_end', status: 'error', usage: {} },
        ]),
      ),
    ).rejects.toBeInstanceOf(RunToolRepeatedlyFailingError);
  });

  it('maps anonymization failures to the privacy-safe run error', async () => {
    await expect(
      collect(
        eventsFrom([
          {
            type: 'error',
            code: 'ANONYMIZATION_UNAVAILABLE',
            message: 'Anonymization is unavailable',
          },
          { type: 'run_end', status: 'error', usage: {} },
        ]),
      ),
    ).rejects.toBeInstanceOf(RunAnonymizationUnavailableError);
  });

  // The user keeps the privacy-safe run code, but the classified provider
  // failure serialized into details must be rebuilt as `cause` so
  // reportUnexpectedError groups the incident under
  // PROVIDER_UNAVAILABLE_TIMEOUT_ANONYMIZE (AYC-654).
  it('rebuilds a classified anonymize outage as the run error cause', async () => {
    const result = collect(
      eventsFrom([
        {
          type: 'error',
          code: 'ANONYMIZATION_UNAVAILABLE',
          message: 'Anonymization is unavailable',
          details: {
            hostError: {
              type: 'provider_timeout',
              context: { provider: 'anonymize' },
            },
          },
        },
        { type: 'run_end', status: 'error', usage: {} },
      ]),
    );

    const error: unknown = await result.catch((caught: unknown) => caught);
    expect(error).toBeInstanceOf(RunAnonymizationUnavailableError);
    expect((error as Error).cause).toMatchObject({
      code: 'PROVIDER_UNAVAILABLE_TIMEOUT_ANONYMIZE',
    });
  });

  it('rebuilds a thread-mask failure while preserving the client error code', async () => {
    const result = collect(
      eventsFrom([
        {
          type: 'error',
          code: 'ANONYMIZATION_UNAVAILABLE',
          message: 'Anonymization is unavailable',
          details: {
            hostError: {
              type: 'thread_pii_mask_failure',
              context: {
                code: 'THREAD_PII_MASK_PERSISTENCE_FAILED',
                stage: 'new_masks_persistence',
                textLength: 24,
                newMaskCount: 1,
                databaseCode: '23505',
                causeType: 'QueryFailedError',
              },
            },
          },
        },
        { type: 'run_end', status: 'error', usage: {} },
      ]),
    );

    const error: unknown = await result.catch((caught: unknown) => caught);
    expect(error).toBeInstanceOf(RunAnonymizationUnavailableError);
    expect(error).toMatchObject({
      name: 'THREAD_PII_MASK_PERSISTENCE_FAILED',
      code: 'RUN_ANONYMIZATION_UNAVAILABLE',
      cause: {
        code: 'THREAD_PII_MASK_PERSISTENCE_FAILED',
        metadata: {
          stage: 'new_masks_persistence',
          textLength: 24,
          newMaskCount: 1,
          databaseCode: '23505',
          causeType: 'QueryFailedError',
        },
      },
    });
  });

  it('maps an oversized latest turn to a context-budget error', async () => {
    await expect(
      collect(
        eventsFrom([
          {
            type: 'error',
            code: 'CONTEXT_BUDGET_EXCEEDED',
            message: 'The latest turn exceeds the context budget',
          },
          { type: 'run_end', status: 'error', usage: {} },
        ]),
      ),
    ).rejects.toBeInstanceOf(RunContextBudgetExceededError);
  });

  it('maps a latest message over the provider image limit to an image-limit error clients can act on', async () => {
    await expect(
      collect(
        eventsFrom([
          {
            type: 'error',
            code: 'IMAGE_LIMIT_EXCEEDED',
            message: 'The latest message has too many images',
            details: { maxImages: 8 },
          },
          { type: 'run_end', status: 'error', usage: {} },
        ]),
      ),
    ).rejects.toMatchObject({
      code: 'RUN_IMAGE_LIMIT_EXCEEDED',
      statusCode: 400,
      metadata: { maxImages: 8 },
    });
  });
});

function collectProviderFailure(error: ModelProviderError) {
  const provider: ModelProvider = {
    name: 'anthropic:claude-sonnet-4-5',
    async *stream() {
      yield await Promise.reject(error);
    },
  };
  const context = RunContext.create();
  const models = RuntimeModelRegistry.attach(context);
  models.register(provider, {
    name: 'claude-sonnet-4-5',
    provider: 'anthropic',
  } as LanguageModel);
  return collect(
    run({
      instructions: 'Assist a municipal clerk.',
      model: provider,
      messages: [
        {
          role: 'user',
          content: [{ type: 'text', text: 'Inspect this request.' }],
        },
      ],
      context,
      retry: { maxRetries: 0 },
    }),
    createLoggerMock(),
    models,
  );
}
