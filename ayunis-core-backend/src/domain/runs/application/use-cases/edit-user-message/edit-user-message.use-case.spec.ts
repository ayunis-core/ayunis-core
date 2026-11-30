import type { UUID } from 'crypto';
import { getFromUserContext } from 'src/common/context/testing/context.fixtures';
import type { ContextService } from 'src/common/context/services/context.service';
import type { Thread } from 'src/domain/threads/domain/thread.entity';
import type { PermittedLanguageModel } from 'src/domain/models/domain/permitted-model.entity';
import type { Message } from 'src/domain/messages/domain/message.entity';
import { UserMessage } from 'src/domain/messages/domain/messages/user-message.entity';
import { AssistantMessage } from 'src/domain/messages/domain/messages/assistant-message.entity';
import { TextMessageContent } from 'src/domain/messages/domain/message-contents/text-message-content.entity';
import { ImageMessageContent } from 'src/domain/messages/domain/message-contents/image-message-content.entity';
import {
  MessageContentInvalidError,
  MessageNotEditableError,
  MessageNotFoundError,
} from 'src/domain/messages/application/messages.errors';
import {
  RunAnonymizationUnavailableError,
  RunNoModelFoundError,
} from 'src/domain/runs/application/runs.errors';
import { EditUserMessageUseCase } from './edit-user-message.use-case';
import { EditUserMessageCommand } from './edit-user-message.command';

const threadId = '123e4567-e89b-12d3-a456-426614174000' as UUID;
const userId = '223e4567-e89b-12d3-a456-426614174000' as UUID;
const orgId = '323e4567-e89b-12d3-a456-426614174000' as UUID;

const question = new UserMessage({
  id: '0b9d6c1e-6f2a-4c1e-9a7d-2f3e4a5b6c71',
  threadId,
  content: [
    new TextMessageContent('Answer as the town clerk', null, true),
    new TextMessageContent('Wann tagt der Bauausschuss?'),
    new ImageMessageContent(0, 'image/png', 'Sitzungsplan'),
  ],
});
const answer = new AssistantMessage({
  id: '0b9d6c1e-6f2a-4c1e-9a7d-2f3e4a5b6c72',
  threadId,
  content: [new TextMessageContent('Am Donnerstag.')],
});
const nudge = new UserMessage({
  id: '0b9d6c1e-6f2a-4c1e-9a7d-2f3e4a5b6c73',
  threadId,
  content: [new TextMessageContent('Call finish_routine', null, false, true)],
});

function setup(options: {
  isAnonymous?: boolean;
  anonymousOnlyGrant?: boolean;
  grantRevoked?: boolean;
  anonymizerDown?: boolean;
}) {
  const thread = {
    id: threadId,
    isAnonymous: options.isAnonymous ?? false,
    model: {
      model: { id: 'catalog-model' },
    } as unknown as PermittedLanguageModel,
    messages: [question, answer, nudge] as Message[],
  } as Thread;
  const update = jest.fn().mockResolvedValue(undefined);
  const resolve = options.grantRevoked
    ? jest.fn().mockRejectedValue(new RunNoModelFoundError({ threadId }))
    : jest
        .fn()
        .mockResolvedValue({ anonymousOnly: options.anonymousOnlyGrant });
  const anonymize = options.anonymizerDown
    ? jest.fn().mockRejectedValue(new Error('engine down'))
    : jest.fn().mockResolvedValue({
        anonymizedText: 'Wann tagt {{pii:PERSON_1}}?',
        masks: [],
      });
  const useCase = new EditUserMessageUseCase(
    {
      get: jest.fn(getFromUserContext({ userId, orgId })),
    } as unknown as ContextService,
    { execute: jest.fn().mockResolvedValue({ thread }) } as never,
    { resolve } as never,
    { execute: anonymize } as never,
    { execute: update } as never,
  );
  const saved = () => update.mock.calls[0]?.[0]?.message as UserMessage;
  return { useCase, update, saved };
}

const edit = (messageId: UUID, text = 'Wann tagt Frau Muster?') =>
  new EditUserMessageCommand(threadId, messageId, text);

const texts = (message: UserMessage) =>
  message.content.map((content) =>
    content instanceof TextMessageContent ? content.text : content.type,
  );

describe('EditUserMessageUseCase', () => {
  it('replaces only what the user wrote and keeps skill instructions and images', async () => {
    const { useCase, saved } = setup({});

    await useCase.execute(edit(question.id));

    expect(saved().id).toBe(question.id);
    expect(texts(saved())).toEqual([
      'Answer as the town clerk',
      'Wann tagt Frau Muster?',
      'image',
    ]);
  });

  it.each([
    ['an anonymous chat', { isAnonymous: true }],
    ['a model granted anonymous-only', { anonymousOnlyGrant: true }],
    ['a model the user no longer has', { grantRevoked: true }],
  ])('never stores the raw text in %s', async (_case, options) => {
    const { useCase, saved } = setup(options);

    await useCase.execute(edit(question.id));

    expect(texts(saved())).toContain('Wann tagt {{pii:PERSON_1}}?');
    expect(texts(saved())).not.toContain('Wann tagt Frau Muster?');
  });

  it('saves nothing when an anonymous chat cannot be anonymized', async () => {
    const { useCase, update } = setup({
      isAnonymous: true,
      anonymizerDown: true,
    });

    await expect(useCase.execute(edit(question.id))).rejects.toBeInstanceOf(
      RunAnonymizationUnavailableError,
    );
    expect(update).not.toHaveBeenCalled();
  });

  it.each([
    ['an answer', edit(answer.id), MessageNotEditableError],
    ['a routine nudge', edit(nudge.id), MessageNotEditableError],
    [
      'a message of another chat',
      edit('0b9d6c1e-6f2a-4c1e-9a7d-2f3e4a5b6c79'),
      MessageNotFoundError,
    ],
    ['blank text', edit(question.id, '   '), MessageContentInvalidError],
  ])('refuses %s and saves nothing', async (_case, command, error) => {
    const { useCase, update } = setup({});

    await expect(useCase.execute(command)).rejects.toBeInstanceOf(error);
    expect(update).not.toHaveBeenCalled();
  });
});
