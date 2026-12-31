import type { UUID } from 'crypto';
import { getFromUserContext } from 'src/common/context/testing/context.fixtures';
import type { ContextService } from 'src/common/context/services/context.service';
import type { Message } from 'src/domain/messages/domain/message.entity';
import { UserMessage } from 'src/domain/messages/domain/messages/user-message.entity';
import { AssistantMessage } from 'src/domain/messages/domain/messages/assistant-message.entity';
import { TextMessageContent } from 'src/domain/messages/domain/message-contents/text-message-content.entity';
import { ImageMessageContent } from 'src/domain/messages/domain/message-contents/image-message-content.entity';
import {
  MessageNotEditableError,
  MessageNotFoundError,
} from 'src/domain/messages/application/messages.errors';
import { MessageContentInvalidError } from 'src/domain/messages/domain/messages.errors';
import { EditUserMessageUseCase } from './edit-user-message.use-case';
import {
  EditUserMessageCommand,
  type EditedMessageChat,
} from './edit-user-message.command';

const threadId = '123e4567-e89b-12d3-a456-426614174000' as UUID;
const otherThreadId = '123e4567-e89b-12d3-a456-426614174009' as UUID;
const userId = '223e4567-e89b-12d3-a456-426614174000' as UUID;
const orgId = '323e4567-e89b-12d3-a456-426614174000' as UUID;
const modelId = '423e4567-e89b-12d3-a456-426614174000' as UUID;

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
const otherChatQuestion = new UserMessage({
  id: '0b9d6c1e-6f2a-4c1e-9a7d-2f3e4a5b6c74',
  threadId: otherThreadId,
  content: [new TextMessageContent('Eine fremde Frage')],
});

function setup(options: {
  grant?: 'regular' | 'anonymous-only' | 'revoked';
  anonymizerDown?: boolean;
}) {
  const stored: Message[] = [question, answer, nudge, otherChatQuestion];
  const updateContent = jest.fn().mockResolvedValue(undefined);
  const findById = jest.fn((id: UUID) =>
    Promise.resolve(stored.find((message) => message.id === id) ?? null),
  );
  const grant = options.grant ?? 'regular';
  const models =
    grant === 'revoked'
      ? []
      : [{ model: { id: modelId }, anonymousOnly: grant === 'anonymous-only' }];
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
    { findById, updateContent } as never,
    { execute: jest.fn().mockResolvedValue({ models }) } as never,
    { execute: anonymize } as never,
  );
  const saved = () => updateContent.mock.calls[0]?.[0] as UserMessage;
  return { useCase, updateContent, saved };
}

const chat = (isAnonymous = false): EditedMessageChat => ({
  id: threadId,
  isAnonymous,
  modelId,
});

const edit = (
  messageId: UUID,
  options: { text?: string; anonymousChat?: boolean } = {},
) =>
  new EditUserMessageCommand(
    chat(options.anonymousChat),
    messageId,
    options.text ?? 'Wann tagt Frau Muster?',
  );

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
    ['an anonymous chat', {}, true],
    ['a model granted anonymous-only', { grant: 'anonymous-only' }, false],
    ['a model the user no longer has', { grant: 'revoked' }, false],
  ] as const)(
    'never stores the raw text in %s',
    async (_case, options, anonymousChat) => {
      const { useCase, saved } = setup(options);

      await useCase.execute(edit(question.id, { anonymousChat }));

      expect(texts(saved())).toContain('Wann tagt {{pii:PERSON_1}}?');
      expect(texts(saved())).not.toContain('Wann tagt Frau Muster?');
    },
  );

  it('saves nothing when an anonymous chat cannot be anonymized', async () => {
    const { useCase, updateContent } = setup({ anonymizerDown: true });

    await expect(
      useCase.execute(edit(question.id, { anonymousChat: true })),
    ).rejects.toBeDefined();
    expect(updateContent).not.toHaveBeenCalled();
  });

  it.each([
    ['an answer', edit(answer.id), MessageNotEditableError],
    ['a routine nudge', edit(nudge.id), MessageNotEditableError],
    [
      'a message of another chat',
      edit(otherChatQuestion.id),
      MessageNotFoundError,
    ],
    [
      'an unknown message',
      edit('0b9d6c1e-6f2a-4c1e-9a7d-2f3e4a5b6c79'),
      MessageNotFoundError,
    ],
    [
      'blank text',
      edit(question.id, { text: '   ' }),
      MessageContentInvalidError,
    ],
  ])('refuses %s and saves nothing', async (_case, command, error) => {
    const { useCase, updateContent } = setup({});

    await expect(useCase.execute(command)).rejects.toBeInstanceOf(error);
    expect(updateContent).not.toHaveBeenCalled();
  });
});
