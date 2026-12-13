import {
  MockProvider,
  textTurn,
  type Message,
  type RunEvent,
} from '@ayunis/agent-runtime';
import type { TokenEstimator } from '@ayunis/inference';
import { randomUUID, type UUID } from 'crypto';
import { PiiCategory } from 'src/common/anonymization/domain/pii-category.enum';
import type { ImageContentService } from 'src/domain/messages/application/services/image-content.service';
import { TextMessageContent } from 'src/domain/messages/domain/message-contents/text-message-content.entity';
import type { Message as ThreadMessage } from 'src/domain/messages/domain/message.entity';
import { AssistantMessage } from 'src/domain/messages/domain/messages/assistant-message.entity';
import { UserMessage } from 'src/domain/messages/domain/messages/user-message.entity';
import type { LanguageModel } from 'src/domain/models/domain/models/language.model';
import { MapMessagesToInferenceUseCase } from 'src/domain/messages/application/use-cases/map-messages-to-inference/map-messages-to-inference.use-case';
import type { ResolveModelProviderUseCase } from 'src/domain/models/application/use-cases/resolve-model-provider/resolve-model-provider.use-case';
import { RuntimeHistoryMaterializer } from 'src/domain/runs/application/services/agent-runtime/runtime-history-materializer.service';
import { RuntimeToolIntegrationRegistry } from 'src/domain/runs/application/services/agent-runtime/runtime-tool-integration.registry';
import type { GetThreadPiiMasksUseCase } from 'src/domain/thread-pii-masks/application/use-cases/get-thread-pii-masks/get-thread-pii-masks.use-case';
import { ThreadPiiMask } from 'src/domain/thread-pii-masks/domain/thread-pii-mask.entity';
import { ThreadCompaction } from 'src/domain/threads/domain/thread-compaction.entity';
import { Thread } from 'src/domain/threads/domain/thread.entity';
import { RunAssemblyService } from './run-assembly.service';
import { UnmaskedTermsService } from './unmasked-terms.service';

const userId = randomUUID();
const orgId = randomUUID();

function userMessage(threadId: UUID, text: string): UserMessage {
  return new UserMessage({
    threadId,
    content: [new TextMessageContent(text)],
  });
}

function assistantMessage(threadId: UUID, text: string): AssistantMessage {
  return new AssistantMessage({
    threadId,
    content: [new TextMessageContent(text)],
  });
}

function conversation(threadId: UUID): ThreadMessage[] {
  return [
    userMessage(threadId, 'Wann hat das Bürgerbüro geöffnet?'),
    assistantMessage(threadId, 'Montag bis Freitag von 8 bis 12 Uhr.'),
    userMessage(threadId, 'Und am Samstag?'),
    assistantMessage(threadId, 'Samstags ist geschlossen.'),
    userMessage(threadId, 'Kann ich einen Termin vereinbaren?'),
  ];
}

const estimator: TokenEstimator = {
  exact: false,
  tokensPerMessage: 0,
  tokensPerImage: 1_600,
  countText: (text) => (text ? 1 : 0),
  countTools: () => 0,
};

const stubHookFactory = { create: () => ({ name: 'stub' }) } as never;

async function firstModelRequest(
  thread: Thread,
  masks: ThreadPiiMask[] = [],
): Promise<readonly Message[]> {
  const provider = Object.assign(new MockProvider([textTurn('Ja.')]), {
    tokenEstimator: estimator,
  });
  const service = new RunAssemblyService(
    new UnmaskedTermsService({
      execute: jest.fn().mockResolvedValue(masks),
    } as unknown as GetThreadPiiMasksUseCase),
    {
      execute: jest.fn().mockResolvedValue(provider),
    } as unknown as ResolveModelProviderUseCase,
    new RuntimeHistoryMaterializer(
      new MapMessagesToInferenceUseCase({} as ImageContentService),
    ),
    stubHookFactory,
    stubHookFactory,
    stubHookFactory,
    stubHookFactory,
    stubHookFactory,
    stubHookFactory,
    stubHookFactory,
    stubHookFactory,
  );
  const assembled = await service.assemble(
    {
      thread,
      model: { contextWindowSize: 200_000 } as LanguageModel,
      orgId,
      userId,
      isAnonymous: thread.isAnonymous,
      instructions: 'Answer municipal service questions.',
      maxIterations: 5,
      profileHooks: [],
      tools: [],
      backendTools: [],
      toolIntegrations: new RuntimeToolIntegrationRegistry([]),
      awaitingClientResultToolNames: new Set(),
    },
    () => undefined,
  );
  const events: RunEvent[] = [];
  for await (const event of assembled.events) events.push(event);
  expect(events.at(-1)).toMatchObject({ type: 'run_end', status: 'completed' });
  return provider.requests[0].messages;
}

function texts(messages: readonly Message[]): string[] {
  return messages.flatMap((message) =>
    message.content.flatMap((content) =>
      content.type === 'text' ? [content.text] : [],
    ),
  );
}

describe('RunAssemblyService history', () => {
  it('sends the whole history when the thread has no compaction', async () => {
    const threadId = randomUUID();
    const messages = conversation(threadId);
    const thread = new Thread({ id: threadId, userId, messages });

    const request = await firstModelRequest(thread);

    expect(texts(request)).toEqual([
      'Wann hat das Bürgerbüro geöffnet?',
      'Montag bis Freitag von 8 bis 12 Uhr.',
      'Und am Samstag?',
      'Samstags ist geschlossen.',
      'Kann ich einen Termin vereinbaren?',
    ]);
  });

  it('replaces the messages up to the cut with the stored summary', async () => {
    const threadId = randomUUID();
    const messages = conversation(threadId);
    const thread = new Thread({
      id: threadId,
      userId,
      messages,
      compaction: new ThreadCompaction({
        threadId,
        summary: 'Das Bürgerbüro ist Mo–Fr 8–12 Uhr geöffnet.',
        lastCompactedMessageId: messages[1].id,
      }),
    });

    const request = await firstModelRequest(thread);

    expect(request.map((message) => message.role)).toEqual([
      'user',
      'user',
      'assistant',
      'user',
    ]);
    expect(texts(request)[0]).toContain(
      '<conversation_summary>\nDas Bürgerbüro ist Mo–Fr 8–12 Uhr geöffnet.\n</conversation_summary>',
    );
    expect(texts(request).slice(1)).toEqual([
      'Und am Samstag?',
      'Samstags ist geschlossen.',
      'Kann ich einen Termin vereinbaren?',
    ]);
  });

  it('keeps the summary of an anonymous thread tokenized except for unmasked entries', async () => {
    const threadId = randomUUID();
    const messages = conversation(threadId);
    const thread = new Thread({
      id: threadId,
      userId,
      messages,
      isAnonymous: true,
      compaction: new ThreadCompaction({
        threadId,
        summary:
          '{{pii:PERSON_NAME_1}} fragt nach einem Termin in {{pii:LOCATION_1}}.',
        lastCompactedMessageId: messages[3].id,
      }),
    });
    const masks = [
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
    ];

    const request = await firstModelRequest(thread, masks);

    const [summary] = texts(request);
    expect(summary).toContain(
      'Anna Schmidt fragt nach einem Termin in {{pii:LOCATION_1}}.',
    );
    expect(summary).not.toContain('Laichingen');
  });
});
