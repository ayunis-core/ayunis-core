import { describe, expect, it, vi } from 'vitest';

import { ProviderError } from '../contracts/errors';
import type { ModelCallOutcome, ModelCallTrigger } from '../contracts/hook';
import type { ProviderFailureFacts } from '../contracts/provider';
import {
  DEFAULT_RETRY_CONFIG,
  type ResolvedRetryConfig,
} from '../contracts/run-input';
import {
  callModelWithRecovery,
  TerminalModelCallError,
  type ModelCallRecoveryOptions,
} from './model-call-recovery';
import { providerRetryDelay, resolveRetryConfig } from './retry-policy';

interface OutcomeOverrides {
  readonly visibleOutput?: boolean;
  readonly producedOutput?: boolean;
  readonly providerConsumptionStarted?: boolean;
  readonly retryAfterMs?: number;
}

const identity = (trigger: ModelCallTrigger, callSequence: number) => ({
  modelCallId: `call-${callSequence}`,
  runId: 'run-1',
  turn: 1,
  callSequence,
  trigger,
  model: { name: 'azure:gpt', stream: vi.fn() },
});

const base = (trigger: ModelCallTrigger, callSequence: number) => ({
  ...identity(trigger, callSequence),
  message: { role: 'assistant' as const, content: [] },
  usage: {},
  finishReason: 'stop' as const,
  providerConsumptionStarted: false,
  producedOutput: false,
  visibleOutput: false,
  durationMs: 1,
});

const midStreamRateLimit = (
  trigger: ModelCallTrigger,
  callSequence: number,
  overrides: OutcomeOverrides = {},
): ModelCallOutcome => {
  const facts: ProviderFailureFacts = {
    kind: 'rate_limit',
    stage: 'stream_consumption',
    upstreamStatus: 429,
    retryAfterMs: overrides.retryAfterMs ?? 0,
  };
  return {
    ...base(trigger, callSequence),
    providerConsumptionStarted: true,
    ...overrides,
    type: 'provider_failure',
    outputState: 'partial',
    error: new ProviderError('rate limited', undefined, facts),
    providerFailure: facts,
  };
};

const truncatedStream = (
  trigger: ModelCallTrigger,
  callSequence: number,
  overrides: OutcomeOverrides = {},
): ModelCallOutcome => {
  const facts: ProviderFailureFacts = {
    kind: 'connection',
    stage: 'stream_consumption',
    transportCode: 'HPE_INVALID_EOF_STATE',
  };
  return {
    ...base(trigger, callSequence),
    providerConsumptionStarted: true,
    ...overrides,
    type: 'provider_failure',
    outputState: 'partial',
    error: new ProviderError('connection lost', undefined, facts),
    providerFailure: facts,
  };
};

const contextLengthRejection = (
  trigger: ModelCallTrigger,
  callSequence: number,
  rejectionReason:
    'context_length_exceeded' | 'content_filter' = 'context_length_exceeded',
): ModelCallOutcome => {
  const facts: ProviderFailureFacts = {
    kind: 'rejection',
    stage: 'stream_establishment',
    upstreamStatus: 400,
    rejectionReason,
    contextOverflowTokens: 950,
  };
  return {
    ...base(trigger, callSequence),
    type: 'provider_failure',
    outputState: 'partial',
    error: new ProviderError('prompt is too long', undefined, facts),
    providerFailure: facts,
  };
};

const accepted = (
  trigger: ModelCallTrigger,
  callSequence: number,
): ModelCallOutcome => ({
  ...base(trigger, callSequence),
  providerConsumptionStarted: true,
  producedOutput: true,
  visibleOutput: true,
  type: 'accepted',
  outputState: 'final',
});

type Scripted = (
  trigger: ModelCallTrigger,
  callSequence: number,
) => ModelCallOutcome;

interface Harness {
  readonly calls: ModelCallTrigger[];
  readonly waits: number[];
  readonly run: () => Promise<ModelCallOutcome>;
}

// Exact-wait assertions below need the Retry-After spread switched off.
const DETERMINISTIC_RETRY = resolveRetryConfig({
  retryAfter: { jitterMs: 0 },
});

const harness = (
  script: readonly Scripted[],
  maxRetries = DEFAULT_RETRY_CONFIG.maxRetries,
  retry: ResolvedRetryConfig = DETERMINISTIC_RETRY,
): Harness => {
  const calls: ModelCallTrigger[] = [];
  const waits: number[] = [];
  const options: ModelCallRecoveryOptions = {
    maxRetries,
    call: async function* (trigger) {
      calls.push(trigger);
      const attempt = script[calls.length - 1];
      if (!attempt) throw new Error(`unscripted attempt ${calls.length}`);
      const outcome = attempt(trigger, calls.length);
      if (outcome.visibleOutput) yield { type: 'text_delta', delta: 'partial' };
      return outcome;
    },
    providerRetryDelay: (outcome, retryNumber) =>
      outcome.type === 'provider_failure'
        ? providerRetryDelay(retry, outcome.providerFailure, retryNumber)
        : undefined,
    waitForProviderRetry: async (delayMs) => {
      waits.push(delayMs);
    },
    isAborted: () => false,
    isHookAborted: () => false,
  };
  const run = async (): Promise<ModelCallOutcome> => {
    const generator = callModelWithRecovery(options);
    let step = await generator.next();
    while (!step.done) step = await generator.next();
    return step.value;
  };
  return { calls, waits, run };
};

const terminalFailure = async (
  harnessed: Harness,
): Promise<TerminalModelCallError> => {
  try {
    await harnessed.run();
  } catch (error) {
    if (error instanceof TerminalModelCallError) return error;
    throw error;
  }
  throw new Error('expected a terminal model call error');
};

const RETRY_CONTEXT_LENGTH = resolveRetryConfig({
  retryableRejectionReasons: ['context_length_exceeded'],
});

describe('callModelWithRecovery for rejections the host retries', () => {
  it('retries a listed rejection reason immediately and accepts the next attempt', async () => {
    const harnessed = harness(
      [contextLengthRejection, accepted],
      DEFAULT_RETRY_CONFIG.maxRetries,
      RETRY_CONTEXT_LENGTH,
    );

    const outcome = await harnessed.run();

    expect(harnessed.calls).toEqual(['initial', 'provider_retry']);
    expect(harnessed.waits).toEqual([]);
    expect(outcome).toMatchObject({ type: 'accepted', callSequence: 2 });
  });

  it('stays terminal for a rejection by default', async () => {
    const harnessed = harness([contextLengthRejection, accepted]);

    const error = await terminalFailure(harnessed);

    expect(harnessed.calls).toEqual(['initial']);
    expect(error.call).toMatchObject({
      providerFailure: {
        rejectionReason: 'context_length_exceeded',
        contextOverflowTokens: 950,
      },
    });
  });

  it('stays terminal for a rejection with an unlisted reason', async () => {
    const harnessed = harness(
      [
        (trigger, sequence) =>
          contextLengthRejection(trigger, sequence, 'content_filter'),
        accepted,
      ],
      DEFAULT_RETRY_CONFIG.maxRetries,
      RETRY_CONTEXT_LENGTH,
    );

    await terminalFailure(harnessed);

    expect(harnessed.calls).toEqual(['initial']);
  });

  it('stops retrying a listed rejection once the budget is exhausted', async () => {
    const harnessed = harness(
      [contextLengthRejection, contextLengthRejection, accepted],
      1,
      RETRY_CONTEXT_LENGTH,
    );

    await terminalFailure(harnessed);

    expect(harnessed.calls).toEqual(['initial', 'provider_retry']);
  });
});

describe('resolveRetryConfig rejection reasons', () => {
  it('defaults to retrying no rejection', () => {
    expect(resolveRetryConfig().retryableRejectionReasons).toEqual([]);
  });

  it('rejects reasons that are not non-empty strings', () => {
    expect(() =>
      resolveRetryConfig({ retryableRejectionReasons: [''] as never }),
    ).toThrow('retry.retryableRejectionReasons must contain rejection reasons');
  });
});

describe('callModelWithRecovery for mid-stream rate limits', () => {
  it('retries a stream-consumption rate limit with retryAfterMs 0 before visible output and accepts the next attempt', async () => {
    const harnessed = harness([
      (trigger, sequence) => midStreamRateLimit(trigger, sequence),
      accepted,
    ]);

    const outcome = await harnessed.run();

    expect(harnessed.calls).toEqual(['initial', 'provider_retry']);
    expect(harnessed.waits).toEqual([]);
    expect(outcome).toMatchObject({
      type: 'accepted',
      trigger: 'provider_retry',
      callSequence: 2,
    });
  });

  it('waits the provider-requested delay before retrying a non-visible rate limit', async () => {
    const harnessed = harness([
      (trigger, sequence) =>
        midStreamRateLimit(trigger, sequence, { retryAfterMs: 7_000 }),
      accepted,
    ]);

    await harnessed.run();

    expect(harnessed.calls).toEqual(['initial', 'provider_retry']);
    expect(harnessed.waits).toEqual([7_000]);
  });

  it('retries when a consumed chunk produced buffered but not yet visible output', async () => {
    const harnessed = harness([
      (trigger, sequence) =>
        midStreamRateLimit(trigger, sequence, {
          producedOutput: true,
          visibleOutput: false,
        }),
      accepted,
    ]);

    await harnessed.run();

    expect(harnessed.calls).toEqual(['initial', 'provider_retry']);
  });

  it('stays terminal on the first attempt once output reached the consumer', async () => {
    const harnessed = harness([
      (trigger, sequence) =>
        midStreamRateLimit(trigger, sequence, {
          producedOutput: true,
          visibleOutput: true,
        }),
      accepted,
    ]);

    const error = await terminalFailure(harnessed);

    expect(harnessed.calls).toEqual(['initial']);
    expect(error.call).toMatchObject({
      type: 'provider_failure',
      trigger: 'initial',
      visibleOutput: true,
      providerFailure: { kind: 'rate_limit', stage: 'stream_consumption' },
    });
  });

  it('stays terminal once the retry budget is exhausted', async () => {
    const failing: Scripted = (trigger, sequence) =>
      midStreamRateLimit(trigger, sequence);
    const harnessed = harness([failing, failing, failing, failing, accepted]);

    const error = await terminalFailure(harnessed);

    expect(harnessed.calls).toEqual([
      'initial',
      'provider_retry',
      'provider_retry',
      'provider_retry',
    ]);
    expect(error.call).toMatchObject({
      type: 'provider_failure',
      trigger: 'provider_retry',
      callSequence: 4,
    });
  });

  it('stays terminal when the requested wait exceeds the accepted cap', async () => {
    const harnessed = harness([
      (trigger, sequence) =>
        midStreamRateLimit(trigger, sequence, {
          retryAfterMs: DEFAULT_RETRY_CONFIG.retryAfter.maxWaitMs + 1,
        }),
      accepted,
    ]);

    const error = await terminalFailure(harnessed);

    expect(harnessed.calls).toEqual(['initial']);
    expect(error.call).toMatchObject({ trigger: 'initial' });
  });
});

describe('callModelWithRecovery for mid-stream connection failures', () => {
  it('never replays a call whose output already reached the consumer', async () => {
    const harnessed = harness([
      (trigger, sequence) =>
        truncatedStream(trigger, sequence, {
          producedOutput: true,
          visibleOutput: true,
        }),
      accepted,
    ]);

    const error = await terminalFailure(harnessed);

    expect(harnessed.calls).toEqual(['initial']);
    expect(harnessed.waits).toEqual([]);
    expect(error.call).toMatchObject({
      type: 'provider_failure',
      visibleOutput: true,
      providerFailure: { kind: 'connection', stage: 'stream_consumption' },
    });
  });

  it('retries with the connection backoff before any visible output', async () => {
    const harnessed = harness([truncatedStream, truncatedStream, accepted]);

    await expect(harnessed.run()).resolves.toMatchObject({ type: 'accepted' });

    expect(harnessed.calls).toEqual([
      'initial',
      'provider_retry',
      'provider_retry',
    ]);
    expect(harnessed.waits).toEqual([500, 1_000]);
  });
});

describe('Retry-After wait cap and jitter', () => {
  const rateLimit: ProviderFailureFacts = {
    kind: 'rate_limit',
    stage: 'stream_establishment',
    upstreamStatus: 429,
    retryAfterMs: 10_000,
  };

  it('accepts Retry-After values up to 30 s by default', () => {
    expect(DEFAULT_RETRY_CONFIG.retryAfter).toMatchObject({
      precedence: 'retry_after',
      maxWaitMs: 30_000,
      jitterMs: 2_000,
    });
  });

  it('retries a non-visible rate limit with a 25 s Retry-After after at least that wait', async () => {
    const harnessed = harness(
      [
        (trigger, sequence) =>
          midStreamRateLimit(trigger, sequence, { retryAfterMs: 25_000 }),
        accepted,
      ],
      DEFAULT_RETRY_CONFIG.maxRetries,
      DEFAULT_RETRY_CONFIG,
    );

    const outcome = await harnessed.run();

    expect(harnessed.calls).toEqual(['initial', 'provider_retry']);
    expect(harnessed.waits).toHaveLength(1);
    expect(harnessed.waits[0]).toBeGreaterThanOrEqual(25_000);
    expect(harnessed.waits[0]).toBeLessThanOrEqual(
      25_000 + DEFAULT_RETRY_CONFIG.retryAfter.jitterMs,
    );
    expect(outcome).toMatchObject({ type: 'accepted', callSequence: 2 });
  });

  it('stays terminal when the Retry-After exceeds 30 s', async () => {
    const harnessed = harness(
      [
        (trigger, sequence) =>
          midStreamRateLimit(trigger, sequence, { retryAfterMs: 30_001 }),
        accepted,
      ],
      DEFAULT_RETRY_CONFIG.maxRetries,
      DEFAULT_RETRY_CONFIG,
    );

    await terminalFailure(harnessed);

    expect(harnessed.calls).toEqual(['initial']);
    expect(harnessed.waits).toEqual([]);
  });

  it('spreads honoured Retry-After waits without ever firing early', () => {
    const config = resolveRetryConfig({ retryAfter: { jitterMs: 2_000 } });

    const delays = Array.from({ length: 200 }, () =>
      providerRetryDelay(config, rateLimit, 1),
    );

    for (const delay of delays) {
      expect(delay).toBeGreaterThanOrEqual(10_000);
      expect(delay).toBeLessThanOrEqual(12_000);
      expect(Number.isInteger(delay)).toBe(true);
    }
    expect(new Set(delays).size).toBeGreaterThan(1);
  });

  it('keeps the exact Retry-After when the spread is disabled', () => {
    const config = resolveRetryConfig({ retryAfter: { jitterMs: 0 } });

    expect(providerRetryDelay(config, rateLimit, 1)).toBe(10_000);
  });

  it('leaves the backoff path untouched by the Retry-After spread', () => {
    const config = resolveRetryConfig({
      backoff: { initialDelayMs: 500, jitterRatio: 0 },
      retryAfter: { precedence: 'backoff', jitterMs: 2_000 },
    });

    expect(providerRetryDelay(config, rateLimit, 1)).toBe(500);
  });

  it('caps the provider value, not the spread', () => {
    const config = resolveRetryConfig({
      retryAfter: { maxWaitMs: 10_000, jitterMs: 2_000 },
    });

    const delay = providerRetryDelay(config, rateLimit, 1);

    expect(delay).toBeGreaterThanOrEqual(10_000);
    expect(delay).toBeLessThanOrEqual(12_000);
  });

  it.each([-1, Number.NaN, Number.POSITIVE_INFINITY])(
    'rejects an invalid Retry-After jitter: %s',
    (jitterMs) => {
      expect(() => resolveRetryConfig({ retryAfter: { jitterMs } })).toThrow(
        'retry.retryAfter.jitterMs must be a non-negative number',
      );
    },
  );
});

it.each(['context_lenght_exceeded', ' ', 'unknown_reason'])(
  'rejects unsupported retry rejection reasons: %s',
  (reason) => {
    expect(() =>
      resolveRetryConfig({ retryableRejectionReasons: [reason] as never }),
    ).toThrow();
  },
);

it('never retries a listed rejection after visible output', async () => {
  const harnessed = harness(
    [
      (trigger, sequence) => ({
        ...contextLengthRejection(trigger, sequence),
        visibleOutput: true,
        producedOutput: true,
      }),
      accepted,
    ],
    2,
    RETRY_CONTEXT_LENGTH,
  );
  await terminalFailure(harnessed);
  expect(harnessed.calls).toEqual(['initial']);
});
