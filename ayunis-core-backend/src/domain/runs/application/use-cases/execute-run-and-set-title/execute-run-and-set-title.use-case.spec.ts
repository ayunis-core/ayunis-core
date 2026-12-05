import { randomUUID, type UUID } from 'crypto';
import { ExecuteRunAndSetTitleUseCase } from 'src/domain/runs/application/use-cases/execute-run-and-set-title/execute-run-and-set-title.use-case';
import { ExecuteRunAndSetTitleCommand } from 'src/domain/runs/application/use-cases/execute-run-and-set-title/execute-run-and-set-title.command';
import type { ExecuteRunUseCase } from 'src/domain/runs/application/use-cases/execute-run/execute-run.use-case';
import type { FindThreadUseCase } from 'src/domain/threads/application/use-cases/find-thread/find-thread.use-case';
import type { GenerateAndSetThreadTitleUseCase } from 'src/domain/threads/application/use-cases/generate-and-set-thread-title/generate-and-set-thread-title.use-case';
import type { AnonymizeTextForOrgUseCase } from 'src/domain/anonymization-settings/application/use-cases/anonymize-text-for-org/anonymize-text-for-org.use-case';
import type { ContextService } from 'src/common/context/services/context.service';
import type { InferenceAdmissionGuard } from 'src/iam/quotas/application/services/inference-admission-guard.service';
import { PaidCallBilling } from 'src/iam/quotas/application/services/paid-call-billing.service';
import { CreditBudgetExceededError } from 'src/iam/subscriptions/application/subscription.errors';
import { RunUserInput } from 'src/domain/runs/domain/run-input.entity';
import type { Thread } from 'src/domain/threads/domain/thread.entity';
import type {
  RunEvent,
  RunErrorEvent,
  RunMasksEvent,
  RunMessageEvent,
} from 'src/domain/runs/application/run-events';
import { RunPiiMasksUpdate } from 'src/domain/runs/domain/run-pii-masks-update.entity';
import { ThreadPiiMask } from 'src/domain/thread-pii-masks/domain/thread-pii-mask.entity';
import { PiiCategory } from 'src/common/anonymization/domain/pii-category.enum';
import type { Message } from 'src/domain/messages/domain/message.entity';
import {
  QuotaExceededError,
  QuotaErrorCode,
} from 'src/iam/quotas/application/quotas.errors';
import { QuotaType } from 'src/iam/quotas/domain/quota-type.enum';
import { setError } from '@appsignal/nodejs';
import { ProviderTimeoutError } from 'src/common/errors/provider.errors';

jest.mock('@appsignal/nodejs', () => ({
  setError: jest.fn(),
}));

describe('ExecuteRunAndSetTitleUseCase', () => {
  let useCase: ExecuteRunAndSetTitleUseCase;
  let executeRunUseCase: jest.Mocked<ExecuteRunUseCase>;
  let findThreadUseCase: jest.Mocked<FindThreadUseCase>;
  let generateAndSetThreadTitleUseCase: jest.Mocked<GenerateAndSetThreadTitleUseCase>;
  let anonymizeTextForOrgUseCase: jest.Mocked<AnonymizeTextForOrgUseCase>;
  let contextService: jest.Mocked<ContextService>;
  let inferenceAdmissionGuard: jest.Mocked<InferenceAdmissionGuard>;

  let threadId: UUID;

  function makeThread(): Thread {
    return {
      id: threadId,
      isAnonymous: false,
      messages: [],
    } as unknown as Thread;
  }

  async function drain(
    generator: AsyncGenerator<RunEvent>,
  ): Promise<RunEvent[]> {
    const events: RunEvent[] = [];
    for await (const event of generator) {
      events.push(event);
    }
    return events;
  }

  beforeEach(() => {
    threadId = randomUUID();

    executeRunUseCase = {
      execute: jest.fn(),
    } as unknown as jest.Mocked<ExecuteRunUseCase>;

    findThreadUseCase = {
      execute: jest.fn().mockResolvedValue({
        thread: makeThread(),
        isLongChat: false,
      }),
    } as unknown as jest.Mocked<FindThreadUseCase>;

    generateAndSetThreadTitleUseCase = {
      execute: jest.fn().mockResolvedValue(null),
    } as unknown as jest.Mocked<GenerateAndSetThreadTitleUseCase>;

    anonymizeTextForOrgUseCase = {
      execute: jest.fn(),
    } as unknown as jest.Mocked<AnonymizeTextForOrgUseCase>;

    contextService = {
      get: jest.fn((key: string) =>
        key === 'client' ? undefined : randomUUID(),
      ),
    } as unknown as jest.Mocked<ContextService>;

    inferenceAdmissionGuard = {
      ensureCreditsAvailable: jest.fn().mockResolvedValue(undefined),
    } as unknown as jest.Mocked<InferenceAdmissionGuard>;

    useCase = new ExecuteRunAndSetTitleUseCase(
      executeRunUseCase,
      findThreadUseCase,
      generateAndSetThreadTitleUseCase,
      anonymizeTextForOrgUseCase,
      contextService,
      new PaidCallBilling(inferenceAdmissionGuard, {} as never),
    );
  });

  describe('PII masks stream items', () => {
    it('maps RunPiiMasksUpdate items to masks events before the message event', async () => {
      const mask = new ThreadPiiMask({
        threadId,
        category: PiiCategory.PERSON_NAME,
        maskIndex: 1,
        value: 'Max Mustermann',
      });
      const userMessage = { id: randomUUID() } as unknown as Message;

      executeRunUseCase.execute.mockResolvedValue(
        (async function* () {
          yield new RunPiiMasksUpdate([mask]);
          yield userMessage;
        })(),
      );

      const events = await drain(
        useCase.execute(
          new ExecuteRunAndSetTitleCommand({
            threadId,
            input: new RunUserInput('hello', []),
            streaming: true,
          }),
        ),
      );

      const masksIndex = events.findIndex((e) => e.type === 'masks');
      const messageIndex = events.findIndex((e) => e.type === 'message');
      expect(masksIndex).toBeGreaterThan(-1);
      expect(masksIndex).toBeLessThan(messageIndex);

      const masksEvent = events[masksIndex] as RunMasksEvent;
      expect(masksEvent.masks).toEqual([
        {
          id: mask.id,
          token: '{{pii:PERSON_NAME_1}}',
          value: 'Max Mustermann',
          category: PiiCategory.PERSON_NAME,
          unmasked: false,
        },
      ]);

      const messageEvent = events[messageIndex] as RunMessageEvent;
      expect(messageEvent.message).toBe(userMessage);
    });
  });

  it('forwards the request cancellation signal to ExecuteRunUseCase', async () => {
    const controller = new AbortController();
    executeRunUseCase.execute.mockResolvedValue(
      (async function* (): AsyncGenerator<Message> {
        for (const message of [] as Message[]) {
          yield message;
        }
      })(),
    );

    await drain(
      useCase.execute(
        new ExecuteRunAndSetTitleCommand({
          threadId,
          input: new RunUserInput('hello', []),
          streaming: true,
          signal: controller.signal,
        }),
      ),
    );

    expect(executeRunUseCase.execute).toHaveBeenCalledWith(
      expect.objectContaining({ signal: controller.signal }),
    );
  });

  it.each([
    { client: undefined, profileId: 'chat', surface: 'web' },
    { client: 'outlook', profileId: 'outlook', surface: 'Outlook' },
  ])(
    'selects the $profileId profile for $surface chat',
    async ({ client, profileId }) => {
      const contextId = randomUUID();
      contextService.get.mockImplementation((key) =>
        key === 'client' ? client : contextId,
      );
      executeRunUseCase.execute.mockResolvedValue(
        (async function* (): AsyncGenerator<Message> {
          for (const message of [] as Message[]) {
            yield message;
          }
        })(),
      );

      await drain(
        useCase.execute(
          new ExecuteRunAndSetTitleCommand({
            threadId,
            input: new RunUserInput('Wann ist die Bürgersprechstunde?', []),
            streaming: true,
          }),
        ),
      );

      expect(executeRunUseCase.execute).toHaveBeenCalledWith(
        expect.objectContaining({ profile: { id: profileId } }),
      );
    },
  );

  describe('first-run title', () => {
    function makeTitledThread(): Thread {
      return {
        ...makeThread(),
        model: {
          model: {
            name: 'claude-3-7-sonnet',
            inputTokenCost: 3,
            outputTokenCost: 15,
          },
        },
      } as unknown as Thread;
    }

    function firstRunCommand(signal?: AbortSignal) {
      return new ExecuteRunAndSetTitleCommand({
        threadId,
        input: new RunUserInput('Summarize the budget amendment', []),
        streaming: true,
        signal,
      });
    }

    function titleSignal(): AbortSignal {
      const [titleCommand] =
        generateAndSetThreadTitleUseCase.execute.mock.calls[0];
      if (!titleCommand.signal) throw new Error('Title command has no signal');
      return titleCommand.signal;
    }

    beforeEach(() => {
      findThreadUseCase.execute.mockResolvedValue({
        thread: makeTitledThread(),
        isLongChat: false,
      });
    });

    it('emits the title while the answer is still streaming', async () => {
      let resolveTitle!: (title: string) => void;
      generateAndSetThreadTitleUseCase.execute.mockReturnValue(
        new Promise<string>((resolve) => {
          resolveTitle = resolve;
        }),
      );
      const snapshots = [randomUUID(), randomUUID(), randomUUID()].map(
        (id) => ({ id }) as unknown as Message,
      );
      executeRunUseCase.execute.mockResolvedValue(
        (async function* () {
          yield snapshots[0];
          resolveTitle('Budget amendment');
          await new Promise((resolve) => setImmediate(resolve));
          yield snapshots[1];
          yield snapshots[2];
          return 'completed' as const;
        })(),
      );

      const events = await drain(useCase.execute(firstRunCommand()));

      const titleIndex = events.findIndex((e) => e.type === 'thread');
      const lastMessageIndex = events.findLastIndex(
        (e) => e.type === 'message',
      );
      expect(events[titleIndex]).toMatchObject({
        type: 'thread',
        updateType: 'title_updated',
        title: 'Budget amendment',
      });
      expect(titleIndex).toBeLessThan(lastMessageIndex);
    });

    it('ends the stream without waiting for a title that is not ready', async () => {
      generateAndSetThreadTitleUseCase.execute.mockReturnValue(
        new Promise(() => undefined),
      );
      executeRunUseCase.execute.mockResolvedValue(
        (async function* () {
          yield { id: randomUUID() } as unknown as Message;
          return 'completed' as const;
        })(),
      );

      const events = await drain(useCase.execute(firstRunCommand()));

      expect(events.some((e) => e.type === 'thread')).toBe(false);
      expect(events[events.length - 1]).toMatchObject({
        type: 'session',
        streaming: false,
      });
      expect(titleSignal().aborted).toBe(false);
    });

    it('does not keep a pending title after an aborted first run', async () => {
      const controller = new AbortController();
      generateAndSetThreadTitleUseCase.execute.mockReturnValue(
        new Promise(() => undefined),
      );
      executeRunUseCase.execute.mockResolvedValue(
        (async function* (): AsyncGenerator<Message, 'aborted', void> {
          controller.abort();
          for (const message of [] as Message[]) yield message;
          return 'aborted';
        })(),
      );

      await drain(useCase.execute(firstRunCommand(controller.signal)));

      expect(titleSignal().aborted).toBe(true);
    });

    it('does not keep a pending title after a failed first run', async () => {
      generateAndSetThreadTitleUseCase.execute.mockReturnValue(
        new Promise(() => undefined),
      );
      executeRunUseCase.execute.mockResolvedValue(
        (async function* (): AsyncGenerator<Message> {
          yield { id: randomUUID() } as unknown as Message;
          throw new ProviderTimeoutError({ provider: 'openai' });
        })(),
      );

      const events = await drain(useCase.execute(firstRunCommand()));

      expect(events.some((e) => e.type === 'error')).toBe(true);
      expect(titleSignal().aborted).toBe(true);
    });

    it('does not start a title when the run is rejected before streaming', async () => {
      executeRunUseCase.execute.mockRejectedValue(
        new QuotaExceededError(QuotaType.FAIR_USE_MESSAGES_HIGH, 1, 1, 1),
      );

      await drain(useCase.execute(firstRunCommand()));

      expect(generateAndSetThreadTitleUseCase.execute).not.toHaveBeenCalled();
    });

    // The run's own credit gate runs lazily before its first model call, so
    // it has not admitted anything yet when the title starts.
    it('does not generate a title the credit gate rejects', async () => {
      inferenceAdmissionGuard.ensureCreditsAvailable.mockRejectedValue(
        new CreditBudgetExceededError(),
      );
      executeRunUseCase.execute.mockResolvedValue(
        (async function* () {
          yield { id: randomUUID() } as unknown as Message;
          return 'completed' as const;
        })(),
      );

      const events = await drain(useCase.execute(firstRunCommand()));
      await new Promise((resolve) => setImmediate(resolve));

      expect(
        inferenceAdmissionGuard.ensureCreditsAvailable,
      ).toHaveBeenCalledWith(
        expect.objectContaining({ userId: expect.any(String) }),
      );
      expect(generateAndSetThreadTitleUseCase.execute).not.toHaveBeenCalled();
      expect(events.map((e) => e.type)).toEqual([
        'session',
        'message',
        'session',
      ]);
    });

    it('keeps the run unaffected when title generation fails', async () => {
      generateAndSetThreadTitleUseCase.execute.mockRejectedValue(
        new Error('title model unavailable'),
      );
      const answer = { id: randomUUID() } as unknown as Message;
      executeRunUseCase.execute.mockResolvedValue(
        (async function* () {
          yield answer;
          return 'completed' as const;
        })(),
      );

      const events = await drain(useCase.execute(firstRunCommand()));

      expect(events.map((e) => e.type)).toEqual([
        'session',
        'message',
        'session',
      ]);
    });
  });

  it('closes the active run when its event consumer returns early', async () => {
    const runClosed = jest.fn();
    const assistantMessage = { id: randomUUID() } as unknown as Message;
    executeRunUseCase.execute.mockResolvedValue(
      (async function* () {
        try {
          yield assistantMessage;
          yield { id: randomUUID() } as unknown as Message;
          return 'completed' as const;
        } finally {
          runClosed();
        }
      })(),
    );
    const events = useCase.execute(
      new ExecuteRunAndSetTitleCommand({
        threadId,
        input: new RunUserInput('Summarize the budget amendment', []),
        streaming: true,
      }),
    );

    await events.next();
    await events.next();
    await events.return(undefined);

    expect(runClosed).toHaveBeenCalledTimes(1);
  });

  describe('SSE error event conversion', () => {
    const command = (): ExecuteRunAndSetTitleCommand =>
      new ExecuteRunAndSetTitleCommand({
        threadId,
        input: new RunUserInput('hello', []),
        streaming: true,
      });

    // Pins the catch-block contract: when the inner ExecuteRunUseCase throws
    // a QuotaExceededError, the wrapper must convert it to an SSE error event
    // that carries `code: QUOTA_EXCEEDED` plus the full metadata payload
    // (retryAfterSeconds, limit, windowMs, quotaType) so the frontend can
    // render a tier-aware rate-limit message without the raw enum identifier
    // leaking into `event.message`.
    it('emits a QUOTA_EXCEEDED error event with retry metadata', async () => {
      const limit = 200;
      const windowMs = 60 * 60 * 1000;
      const retryAfterSeconds = 1800;
      const quotaType = QuotaType.FAIR_USE_MESSAGES_HIGH;

      executeRunUseCase.execute.mockRejectedValue(
        new QuotaExceededError(quotaType, limit, windowMs, retryAfterSeconds, {
          currentCount: 201,
        }),
      );

      const events = await drain(useCase.execute(command()));

      const errorEvents = events.filter(
        (e): e is RunErrorEvent => e.type === 'error',
      );
      expect(errorEvents).toHaveLength(1);
      const [errorEvent] = errorEvents;

      expect(errorEvent.code).toBe(QuotaErrorCode.QUOTA_EXCEEDED);
      expect(errorEvent.threadId).toBe(threadId);

      // The metadata payload from QuotaExceededError must be spread into
      // `details` so SSE consumers can branch on retryAfterSeconds etc.
      expect(errorEvent.details).toEqual(
        expect.objectContaining({
          retryAfterSeconds,
          limit,
          windowMs,
          quotaType,
          currentCount: 201,
        }),
      );

      // The user-facing message must not leak super-admin-configurable
      // implementation details — neither the raw enum identifier nor the
      // configured limit. Numeric values stay in `details` for SSE consumers.
      expect(errorEvent.message).not.toContain(quotaType);
      expect(errorEvent.message).not.toContain(String(limit));

      // Session frame discipline: open -> error -> close.
      expect(events[0]).toEqual(
        expect.objectContaining({ type: 'session', streaming: true }),
      );
      expect(events[events.length - 1]).toEqual(
        expect.objectContaining({ type: 'session', streaming: false }),
      );
    });

    it('does not expose server-error details in an SSE event', async () => {
      executeRunUseCase.execute.mockRejectedValue(
        new ProviderTimeoutError(
          { provider: 'openai', host: 'internal.provider.example' },
          new Error('socket timed out with apiKey=secret'),
        ),
      );

      const events = await drain(useCase.execute(command()));
      const errorEvent = events.find(
        (event): event is RunErrorEvent => event.type === 'error',
      );

      expect(errorEvent).toMatchObject({
        code: 'PROVIDER_UNAVAILABLE_TIMEOUT_OPENAI',
        message: 'Internal server error',
      });
      expect(errorEvent?.details).toBeUndefined();
    });

    // The SSE response is committed as 200 before the run executes, so the
    // global exception filter never sees run failures. The catch here is the
    // only place a classified provider outage can become an AppSignal
    // incident (AYC-653).
    it('reports 5xx failures to AppSignal from the SSE catch', async () => {
      const outage = new ProviderTimeoutError({ provider: 'openai' });
      executeRunUseCase.execute.mockRejectedValue(outage);

      await drain(useCase.execute(command()));

      expect(setError).toHaveBeenCalledWith(outage);
    });

    it('does not report expected client errors to AppSignal', async () => {
      (setError as jest.Mock).mockClear();
      executeRunUseCase.execute.mockRejectedValue(
        new QuotaExceededError(QuotaType.FAIR_USE_MESSAGES_HIGH, 1, 1, 1),
      );

      await drain(useCase.execute(command()));

      expect(setError).not.toHaveBeenCalled();
    });
  });
});
