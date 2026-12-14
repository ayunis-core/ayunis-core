import {
  MockProvider,
  textTurn,
  toolCallTurn,
  type Message,
  type ProviderChunk,
  type ProviderRequest,
  type RunEvent,
  type Tool,
} from '@ayunis/agent-runtime';
import type { TokenEstimator } from '@ayunis/inference';
import { randomUUID, type UUID } from 'crypto';
import { PiiCategory } from 'src/common/anonymization/domain/pii-category.enum';
import type { ImageContentService } from 'src/domain/messages/application/services/image-content.service';
import { TextMessageContent } from 'src/domain/messages/domain/message-contents/text-message-content.entity';
import { ToolResultMessageContent } from 'src/domain/messages/domain/message-contents/tool-result.message-content.entity';
import { ToolUseMessageContent } from 'src/domain/messages/domain/message-contents/tool-use.message-content.entity';
import type { Message as ThreadMessage } from 'src/domain/messages/domain/message.entity';
import { AssistantMessage } from 'src/domain/messages/domain/messages/assistant-message.entity';
import { ToolResultMessage } from 'src/domain/messages/domain/messages/tool-result-message.entity';
import { UserMessage } from 'src/domain/messages/domain/messages/user-message.entity';
import { MapMessagesToInferenceUseCase } from 'src/domain/messages/application/use-cases/map-messages-to-inference/map-messages-to-inference.use-case';
import type { ResolveModelProviderUseCase } from 'src/domain/models/application/use-cases/resolve-model-provider/resolve-model-provider.use-case';
import type { LanguageModel } from 'src/domain/models/domain/models/language.model';
import { compactionSummaryText } from 'src/domain/runs/application/agent-runtime/compacted-history';
import {
  COMPACTION_FAILED_EVENT,
  COMPACTION_FINISHED_EVENT,
  COMPACTION_STARTED_EVENT,
} from 'src/domain/runs/application/agent-runtime/compaction-events';
import { ContextBudgetHookFactory } from 'src/domain/runs/application/agent-runtime/hooks/context-budget-hook.factory';
import { RuntimeHistoryMaterializer } from 'src/domain/runs/application/agent-runtime/runtime-history-materializer';
import { RuntimeToolIntegrationRegistry } from 'src/domain/runs/application/agent-runtime/runtime-tool-integration.registry';
import { CONVERSATION_SUMMARY_PROMPT } from 'src/domain/runs/application/models/conversation-summary-prompt';
import { ConversationSummarizer } from 'src/domain/runs/application/services/conversation-summarizer.service';
import { RunAssemblyService } from 'src/domain/runs/application/services/run-assembly.service';
import { UnmaskedTermsService } from 'src/domain/runs/application/services/unmasked-terms.service';
import type { GetThreadPiiMasksUseCase } from 'src/domain/thread-pii-masks/application/use-cases/get-thread-pii-masks/get-thread-pii-masks.use-case';
import { ThreadPiiMask } from 'src/domain/thread-pii-masks/domain/thread-pii-mask.entity';
import { ThreadCompaction } from 'src/domain/threads/domain/thread-compaction.entity';
import { Thread } from 'src/domain/threads/domain/thread.entity';
import type { CollectCriticalUsageUseCase } from 'src/domain/usage/application/use-cases/collect-critical-usage/collect-critical-usage.use-case';
import { Attribution } from 'src/domain/usage/domain/value-objects/attribution';
import { UsageCategory } from 'src/domain/usage/domain/value-objects/usage-category.enum';
import type { InferenceAdmissionGuard } from 'src/iam/quotas/application/services/inference-admission-guard.service';
import { PaidCallBilling } from 'src/iam/quotas/application/services/paid-call-billing.service';
import { ContextCompactionHookFactory } from './context-compaction-hook.factory';

const userId = randomUUID();
const orgId = randomUUID();
const INSTRUCTIONS = 'Answer municipal service questions.';

// One token per character keeps every size in these tests exact. With a
// 10,000-token window the message budget is 9,700 minus the 35-token
// instructions: 9,665. Compaction starts above 7,732; the kept turns get
// 3,866 tokens.
const estimator: TokenEstimator = {
  exact: true,
  tokensPerMessage: 0,
  tokensPerImage: 1_600,
  countText: (text) => text.length,
  countTools: () => 0,
};
const BUDGET_TOKENS = 9_665;
const model = {
  contextWindowSize: 10_000,
  consumesCredits: true,
  inputTokenCost: 3,
  outputTokenCost: 15,
} as LanguageModel;

const SUMMARY = 'Die Bürgerin fragt nach den Öffnungszeiten des Bürgerbüros.';

function sized(text: string, length: number): string {
  return text.padEnd(length, '.');
}

function user(threadId: UUID, text: string): UserMessage {
  return new UserMessage({ threadId, content: [new TextMessageContent(text)] });
}

function assistant(threadId: UUID, text: string): AssistantMessage {
  return new AssistantMessage({
    threadId,
    content: [new TextMessageContent(text)],
  });
}

/** Completed question-and-answer turns of `size` tokens each. */
function turns(threadId: UUID, sizes: number[]): ThreadMessage[] {
  return sizes.flatMap((size, index) => [
    user(threadId, sized(`Frage ${index + 1}`, size / 2)),
    assistant(threadId, sized(`Antwort ${index + 1}`, size / 2)),
  ]);
}

interface Harness {
  thread: Thread;
  providerTurns: ProviderChunk[][];
  masks?: ThreadPiiMask[];
  tools?: Tool[];
  admission?: jest.Mock;
  provider?: MockProvider;
  signal?: AbortSignal;
  model?: LanguageModel;
}

async function runThread(harness: Harness) {
  const provider = harness.provider ?? new MockProvider(harness.providerTurns);
  Object.assign(provider, { tokenEstimator: estimator });
  const ensureCreditsAvailable =
    harness.admission ?? jest.fn().mockResolvedValue(undefined);
  const collectCritical = jest.fn().mockResolvedValue(undefined);
  const stub = { create: () => ({ name: 'stub' }) } as never;
  const service = new RunAssemblyService(
    new UnmaskedTermsService({
      execute: jest.fn().mockResolvedValue(harness.masks ?? []),
    } as unknown as GetThreadPiiMasksUseCase),
    {
      execute: jest.fn().mockResolvedValue(provider),
    } as unknown as ResolveModelProviderUseCase,
    new RuntimeHistoryMaterializer(
      new MapMessagesToInferenceUseCase({} as ImageContentService),
    ),
    stub,
    stub,
    stub,
    stub,
    stub,
    stub,
    new ContextCompactionHookFactory(
      new ConversationSummarizer(
        new PaidCallBilling(
          { ensureCreditsAvailable } as unknown as InferenceAdmissionGuard,
          {
            execute: collectCritical,
          } as unknown as CollectCriticalUsageUseCase,
        ),
      ),
    ),
    new ContextBudgetHookFactory(),
  );
  const tools = harness.tools ?? [];
  const assembled = await service.assemble(
    {
      thread: harness.thread,
      model: harness.model ?? model,
      orgId,
      userId,
      isAnonymous: harness.thread.isAnonymous,
      instructions: INSTRUCTIONS,
      maxIterations: 5,
      profileHooks: [],
      tools,
      backendTools: [],
      toolIntegrations: new RuntimeToolIntegrationRegistry([]),
      awaitingClientResultToolNames: new Set(),
    },
    () => undefined,
    harness.signal,
  );
  const events: RunEvent[] = [];
  for await (const event of assembled.events) events.push(event);
  return {
    requests: provider.requests,
    events,
    customEvents: events.flatMap((event) =>
      event.type === 'custom' ? [event] : [],
    ),
    collectCritical,
    ensureCreditsAvailable,
  };
}

function texts(messages: readonly Message[]): string[] {
  return messages.flatMap((message) =>
    message.content.flatMap((content) =>
      content.type === 'text' ? [content.text] : [],
    ),
  );
}

function messageTokens(messages: readonly Message[]): number {
  return messages.reduce(
    (total, message) =>
      total +
      message.content.reduce((sum, content) => {
        if (content.type === 'text') return sum + content.text.length;
        if (content.type === 'tool_use') {
          return (
            sum +
            `${content.id} ${content.name} ${JSON.stringify(content.input)}`
              .length
          );
        }
        if (content.type === 'tool_result') {
          return (
            sum +
            `${content.toolCallId} ${content.toolName} ${content.result}`.length
          );
        }
        return sum;
      }, 0),
    0,
  );
}

/** Every tool result in the request answers a tool call sent before it. */
function expectToolResultsPaired(request: ProviderRequest): void {
  const calledIds = new Set<string>();
  for (const message of request.messages) {
    for (const content of message.content) {
      if (content.type === 'tool_use') calledIds.add(content.id);
      if (content.type === 'tool_result') {
        expect(calledIds).toContain(content.toolCallId);
      }
    }
  }
}

function isSummaryRequest(request: ProviderRequest): boolean {
  return texts(request.messages).at(-1) === CONVERSATION_SUMMARY_PROMPT;
}

describe('ContextCompactionHookFactory', () => {
  it('summarizes the turns before the newest ones and answers from the summary at half the budget', async () => {
    const threadId = randomUUID();
    const messages = [
      ...turns(threadId, [1_500, 1_500, 1_500, 1_500, 1_500, 1_500]),
      user(threadId, sized('Kann ich einen Termin vereinbaren?', 100)),
    ];
    const thread = new Thread({ id: threadId, userId, messages });

    const { requests, customEvents, collectCritical } = await runThread({
      thread,
      providerTurns: [
        textTurn(SUMMARY, {
          inputTokens: 6_900,
          cacheReadInputTokens: 100,
          outputTokens: 60,
        }),
        textTurn('Ja, online oder telefonisch.'),
      ],
    });

    expect(requests).toHaveLength(2);
    const [summaryCall, answerCall] = requests;
    expect(summaryCall.instructions).toBe(INSTRUCTIONS);
    expect(texts(summaryCall.messages)).toEqual([
      ...texts(compactedRuntimeView(messages.slice(0, 8))),
      CONVERSATION_SUMMARY_PROMPT,
    ]);
    expect(texts(answerCall.messages)).toEqual([
      compactionSummaryText(SUMMARY),
      ...texts(compactedRuntimeView(messages.slice(8))),
    ]);
    expect(messageTokens(answerCall.messages)).toBeLessThanOrEqual(
      BUDGET_TOKENS / 2,
    );
    expect(customEvents.map((event) => [event.name, event.data])).toEqual([
      [COMPACTION_STARTED_EVENT, {}],
      [
        COMPACTION_FINISHED_EVENT,
        { summary: SUMMARY, lastCompactedMessageId: messages[7].id },
      ],
    ]);
    expect(collectCritical).toHaveBeenCalledWith(
      expect.objectContaining({
        organizationId: orgId,
        attribution: Attribution.user(userId),
        category: UsageCategory.CHAT,
        consumption: expect.objectContaining({
          inputTokens: 7_000,
          outputTokens: 60,
        }),
        mode: null,
        executionPath: 'agent_runtime',
      }),
    );
  });

  it('compacts between tool calls and does not compact again on the following turns', async () => {
    const threadId = randomUUID();
    const messages = [
      ...turns(threadId, [1_500, 1_500]),
      user(threadId, sized('Welche Unterlagen brauche ich?', 100)),
    ];
    const thread = new Thread({ id: threadId, userId, messages });
    const lookup: Tool = {
      name: 'lookup_service',
      description: 'Looks up a municipal service.',
      parameters: { type: 'object', properties: {} },
      execute: (input) =>
        input.page === 1 ? sized('Leistungsbeschreibung', 5_000) : 'Gebühren',
    };

    const { requests, customEvents } = await runThread({
      thread,
      tools: [lookup],
      providerTurns: [
        toolCallTurn(
          { id: 'call-1', name: 'lookup_service', input: { page: 1 } },
          { inputTokens: 3_200, outputTokens: 20 },
        ),
        textTurn(SUMMARY, { inputTokens: 3_000, outputTokens: 60 }),
        toolCallTurn(
          { id: 'call-2', name: 'lookup_service', input: { page: 2 } },
          { inputTokens: 5_300, outputTokens: 20 },
        ),
        textTurn('Personalausweis und Meldebescheinigung.'),
      ],
    });

    expect(requests.map(isSummaryRequest)).toEqual([false, true, false, false]);
    expect(texts(requests[2].messages)[0]).toBe(compactionSummaryText(SUMMARY));
    for (const request of requests) expectToolResultsPaired(request);
    expect(
      customEvents.filter((event) => event.name === COMPACTION_FINISHED_EVENT),
    ).toHaveLength(1);
  });

  it('measures the context by the latest call instead of adding up the calls', async () => {
    const threadId = randomUUID();
    const thread = new Thread({
      id: threadId,
      userId,
      messages: [
        ...turns(threadId, [1_500, 1_500, 1_500]),
        user(threadId, 'Welche Gebühren fallen an?'),
      ],
    });
    const lookup: Tool = {
      name: 'lookup_service',
      description: 'Looks up a municipal service.',
      parameters: { type: 'object', properties: {} },
      execute: () => 'Gebühren',
    };

    const { requests } = await runThread({
      thread,
      tools: [lookup],
      providerTurns: [
        toolCallTurn(
          { id: 'call-1', name: 'lookup_service', input: { page: 1 } },
          { inputTokens: 4_700, outputTokens: 20 },
        ),
        toolCallTurn(
          { id: 'call-2', name: 'lookup_service', input: { page: 2 } },
          { inputTokens: 4_800, outputTokens: 20 },
        ),
        textTurn('Zehn Euro.'),
      ],
    });

    expect(requests.map(isSummaryRequest)).toEqual([false, false, false]);
  });

  it('keeps a resumed client tool result with its call', async () => {
    const threadId = randomUUID();
    const call = new ToolUseMessageContent('call-outlook', 'read_email', {});
    const messages = [
      ...turns(threadId, [1_500, 1_500, 1_500, 1_500]),
      user(threadId, sized('Fasse die E-Mail zusammen.', 100)),
      new AssistantMessage({ threadId, content: [call] }),
      new ToolResultMessage({
        threadId,
        content: [
          new ToolResultMessageContent(
            'call-outlook',
            'read_email',
            sized('Sehr geehrte Damen und Herren', 2_500),
          ),
        ],
      }),
    ];
    const thread = new Thread({ id: threadId, userId, messages });

    const { requests, customEvents } = await runThread({
      thread,
      providerTurns: [
        textTurn(SUMMARY),
        textTurn('Die E-Mail bittet um einen Termin.'),
      ],
    });

    expect(requests.map(isSummaryRequest)).toEqual([true, false]);
    for (const request of requests) expectToolResultsPaired(request);
    expect(requests[1].messages.map((message) => message.role)).toEqual([
      'user',
      'user',
      'assistant',
      'tool_result',
    ]);
    expect(customEvents.at(-1)?.data).toEqual({
      summary: SUMMARY,
      lastCompactedMessageId: messages[7].id,
    });
  });

  it('folds the stored summary into the next compaction', async () => {
    const threadId = randomUUID();
    const older = turns(threadId, [400]);
    const messages = [
      ...older,
      ...turns(threadId, [1_500, 1_500, 1_500, 1_500, 1_500, 1_500]),
      user(threadId, sized('Und am Samstag?', 100)),
    ];
    const thread = new Thread({
      id: threadId,
      userId,
      messages,
      compaction: new ThreadCompaction({
        threadId,
        summary: 'Frühere Zusammenfassung.',
        lastCompactedMessageId: older[1].id,
      }),
    });

    const { requests } = await runThread({
      thread,
      providerTurns: [textTurn(SUMMARY), textTurn('Samstags ist geschlossen.')],
    });

    expect(isSummaryRequest(requests[0])).toBe(true);
    expect(texts(requests[0].messages)[0]).toBe(
      compactionSummaryText('Frühere Zusammenfassung.'),
    );
  });

  it('reuses the stored summary without a summary call while the thread fits', async () => {
    const threadId = randomUUID();
    const older = turns(threadId, [1_500, 1_500, 1_500, 1_500, 1_500]);
    const messages = [
      ...older,
      ...turns(threadId, [1_500]),
      user(threadId, sized('Und am Samstag?', 100)),
    ];
    const thread = new Thread({
      id: threadId,
      userId,
      messages,
      contextTokens: 2_000,
      compaction: new ThreadCompaction({
        threadId,
        summary: SUMMARY,
        lastCompactedMessageId: older[9].id,
      }),
    });

    const { requests, customEvents } = await runThread({
      thread,
      providerTurns: [textTurn('Samstags ist geschlossen.')],
    });

    expect(requests).toHaveLength(1);
    expect(texts(requests[0].messages)[0]).toBe(compactionSummaryText(SUMMARY));
    expect(customEvents).toEqual([]);
  });

  it('starts from the thread’s last measured size on the first turn', async () => {
    const threadId = randomUUID();
    const messages = [
      ...turns(threadId, [1_500, 1_500, 1_500]),
      user(threadId, sized('Und am Samstag?', 100)),
    ];
    const thread = new Thread({
      id: threadId,
      userId,
      messages,
      contextTokens: 8_000,
    });

    const { requests } = await runThread({
      thread,
      providerTurns: [textTurn(SUMMARY), textTurn('Samstags ist geschlossen.')],
    });

    expect(requests.map(isSummaryRequest)).toEqual([true, false]);
  });

  it('drops the oldest turns from a summary call that would exceed the window', async () => {
    const threadId = randomUUID();
    const messages = [
      ...turns(threadId, [1_900, 3_800, 3_800]),
      user(threadId, sized('Und am Samstag?', 100)),
    ];
    const thread = new Thread({ id: threadId, userId, messages });

    const { requests, customEvents } = await runThread({
      thread,
      providerTurns: [textTurn(SUMMARY), textTurn('Samstags ist geschlossen.')],
    });

    expect(texts(requests[0].messages)).toEqual([
      ...texts(compactedRuntimeView(messages.slice(2, 6))),
      CONVERSATION_SUMMARY_PROMPT,
    ]);
    expect(customEvents.at(-1)?.data).toEqual({
      summary: SUMMARY,
      lastCompactedMessageId: messages[5].id,
    });
  });

  it('keeps the earlier summary when older turns are dropped from a summary call', async () => {
    const threadId = randomUUID();
    const older = turns(threadId, [400]);
    const messages = [
      ...older,
      ...turns(threadId, [1_500, 3_800, 3_800]),
      user(threadId, sized('Und am Samstag?', 100)),
    ];
    const thread = new Thread({
      id: threadId,
      userId,
      messages,
      compaction: new ThreadCompaction({
        threadId,
        summary: 'Frühere Zusammenfassung.',
        lastCompactedMessageId: older[1].id,
      }),
    });

    const { requests } = await runThread({
      thread,
      providerTurns: [textTurn(SUMMARY), textTurn('Samstags ist geschlossen.')],
    });

    expect(texts(requests[0].messages)).toEqual([
      compactionSummaryText('Frühere Zusammenfassung.'),
      ...texts(compactedRuntimeView(messages.slice(4, 8))),
      CONVERSATION_SUMMARY_PROMPT,
    ]);
  });

  it('summarizes the turns that one message pushes past the budget instead of trimming them away', async () => {
    const threadId = randomUUID();
    const earlier = turns(threadId, [3_000, 3_000]);
    const pasted = user(threadId, sized('Bitte prüfe dieses Dokument.', 6_000));
    const thread = new Thread({
      id: threadId,
      userId,
      messages: [...earlier, pasted],
      contextTokens: 6_100,
    });

    const { requests, customEvents } = await runThread({
      thread,
      providerTurns: [
        textTurn(SUMMARY),
        textTurn('Das Dokument ist vollständig.'),
      ],
    });

    expect(requests.map(isSummaryRequest)).toEqual([true, false]);
    expect(texts(requests[0].messages)).toEqual([
      ...texts(compactedRuntimeView(earlier)),
      CONVERSATION_SUMMARY_PROMPT,
    ]);
    expect(texts(requests[1].messages)).toEqual([
      compactionSummaryText(SUMMARY),
      ...texts(compactedRuntimeView([pasted])),
    ]);
    expect(messageTokens(requests[1].messages)).toBeLessThanOrEqual(
      BUDGET_TOKENS,
    );
    expect(customEvents.at(-1)?.data).toEqual({
      summary: SUMMARY,
      lastCompactedMessageId: earlier[3].id,
    });
  });

  it('keeps the stored summary when the history after it exceeds what the run loads', async () => {
    const threadId = randomUUID();
    const older = turns(threadId, [400]);
    const after = turns(threadId, Array<number>(30).fill(1_500));
    const thread = new Thread({
      id: threadId,
      userId,
      messages: [...older, ...after, user(threadId, 'Und am Samstag?')],
      compaction: new ThreadCompaction({
        threadId,
        summary: 'Frühere Zusammenfassung.',
        lastCompactedMessageId: older[1].id,
      }),
    });

    const { requests } = await runThread({
      thread,
      providerTurns: [textTurn(SUMMARY), textTurn('Samstags ist geschlossen.')],
    });

    const [summaryCall, answerCall] = requests;
    expect(isSummaryRequest(summaryCall)).toBe(true);
    expect(texts(summaryCall.messages)[0]).toBe(
      compactionSummaryText('Frühere Zusammenfassung.'),
    );
    expect(texts(summaryCall.messages).at(-2)).toBe(
      texts(compactedRuntimeView([after[55]]))[0],
    );
    expect(
      messageTokens(summaryCall.messages) + Math.floor(BUDGET_TOKENS / 10),
    ).toBeLessThanOrEqual(BUDGET_TOKENS);
    expect(texts(answerCall.messages)).toEqual([
      compactionSummaryText(SUMMARY),
      ...texts(compactedRuntimeView(after.slice(56))),
      'Und am Samstag?',
    ]);
  });

  it('leaves room for the provider’s output cap in a summary call', async () => {
    const threadId = randomUUID();
    const messages = [
      ...turns(threadId, [24_000, 160_000]),
      user(threadId, sized('Und am Samstag?', 100)),
    ];
    const thread = new Thread({ id: threadId, userId, messages });
    const contextWindowSize = 200_000;

    const { requests } = await runThread({
      thread,
      model: { contextWindowSize, consumesCredits: true } as LanguageModel,
      providerTurns: [textTurn(SUMMARY), textTurn('Samstags ist geschlossen.')],
    });

    expect(isSummaryRequest(requests[0])).toBe(true);
    const anthropicMaxTokens = 16_384;
    expect(
      INSTRUCTIONS.length +
        messageTokens(requests[0].messages) +
        anthropicMaxTokens,
    ).toBeLessThanOrEqual(contextWindowSize);
  });

  it('keeps the history and the run going when the summary comes back empty', async () => {
    const threadId = randomUUID();
    const messages = [
      ...turns(threadId, [1_500, 1_500, 1_500, 1_500, 1_500, 1_500]),
      user(threadId, sized('Kann ich einen Termin vereinbaren?', 100)),
    ];
    const thread = new Thread({ id: threadId, userId, messages });

    const { requests, events, customEvents, collectCritical } = await runThread(
      {
        thread,
        providerTurns: [
          [{ finishReason: 'stop', usage: { inputTokens: 7_000 } }],
          textTurn('Ja, online oder telefonisch.'),
        ],
      },
    );

    expect(texts(requests[1].messages)).toEqual(
      texts(compactedRuntimeView(messages)),
    );
    expect(customEvents.map((event) => event.name)).toEqual([
      COMPACTION_STARTED_EVENT,
      COMPACTION_FAILED_EVENT,
    ]);
    expect(events.at(-1)).toMatchObject({
      type: 'run_end',
      status: 'completed',
    });
    expect(collectCritical).toHaveBeenCalledWith(
      expect.objectContaining({
        organizationId: orgId,
        attribution: Attribution.user(userId),
        category: UsageCategory.CHAT,
        consumption: expect.objectContaining({
          inputTokens: 7_000,
          outputTokens: 0,
        }),
        mode: null,
        executionPath: 'agent_runtime',
      }),
    );
  });

  it('makes no summary call when credits are exhausted', async () => {
    const threadId = randomUUID();
    const messages = [
      ...turns(threadId, [1_500, 1_500, 1_500, 1_500, 1_500, 1_500]),
      user(threadId, sized('Kann ich einen Termin vereinbaren?', 100)),
    ];
    const thread = new Thread({ id: threadId, userId, messages });

    const { requests, customEvents } = await runThread({
      thread,
      admission: jest.fn().mockRejectedValue(new Error('credit limit')),
      providerTurns: [textTurn('Ja, online oder telefonisch.')],
    });

    expect(requests.map(isSummaryRequest)).toEqual([false]);
    expect(customEvents.at(-1)?.name).toBe(COMPACTION_FAILED_EVENT);
  });

  it('stores nothing when the run is cancelled during the summary call', async () => {
    const threadId = randomUUID();
    const messages = [
      ...turns(threadId, [1_500, 1_500, 1_500, 1_500, 1_500, 1_500]),
      user(threadId, sized('Kann ich einen Termin vereinbaren?', 100)),
    ];
    const thread = new Thread({ id: threadId, userId, messages });
    const controller = new AbortController();
    const provider = new MockProvider([textTurn(SUMMARY), textTurn('Ja.')]);
    const stream = provider.stream.bind(provider);
    provider.stream = (request) => {
      controller.abort();
      return stream(request);
    };

    const { requests, events, customEvents } = await runThread({
      thread,
      provider,
      providerTurns: [],
      signal: controller.signal,
    });

    expect(requests.map(isSummaryRequest)).toEqual([true]);
    expect(customEvents.map((event) => event.name)).toEqual([
      COMPACTION_STARTED_EVENT,
      COMPACTION_FAILED_EVENT,
    ]);
    expect(events.at(-1)).toMatchObject({ type: 'run_end', status: 'aborted' });
  });

  it('summarizes an anonymous thread in token form with only unmasked entries revealed', async () => {
    const threadId = randomUUID();
    const messages = [
      user(
        threadId,
        sized('{{pii:PERSON_NAME_1}} wohnt in {{pii:LOCATION_1}}.', 750),
      ),
      assistant(threadId, sized('Danke.', 750)),
      ...turns(threadId, [1_500, 1_500, 1_500, 1_500, 1_500]),
      user(threadId, sized('Kann ich einen Termin vereinbaren?', 100)),
    ];
    const thread = new Thread({
      id: threadId,
      userId,
      messages,
      isAnonymous: true,
    });
    const tokenSummary = 'Anna Schmidt wohnt in {{pii:LOCATION_1}}.';

    const { requests, customEvents } = await runThread({
      thread,
      masks: [
        new ThreadPiiMask({
          threadId,
          category: PiiCategory.PERSON_NAME,
          maskIndex: 1,
          value: 'Anna Schmidt',
          unmasked: true,
        }),
        new ThreadPiiMask({
          threadId,
          category: PiiCategory.LOCATION,
          maskIndex: 1,
          value: 'Laichingen',
        }),
      ],
      providerTurns: [textTurn(tokenSummary), textTurn('Ja.')],
    });

    const summaryInput = JSON.stringify(requests[0].messages);
    expect(summaryInput).toContain('Anna Schmidt wohnt in {{pii:LOCATION_1}}.');
    expect(summaryInput).not.toContain('Laichingen');
    expect(customEvents.at(-1)?.data).toMatchObject({ summary: tokenSummary });
  });
});

/** The runtime view of stored text messages, for comparing texts only. */
function compactedRuntimeView(messages: readonly ThreadMessage[]): Message[] {
  return messages.map((message) => ({
    role: message instanceof UserMessage ? 'user' : 'assistant',
    content: message.content.flatMap((content) =>
      content instanceof TextMessageContent
        ? [{ type: 'text' as const, text: content.text }]
        : [],
    ),
  }));
}
