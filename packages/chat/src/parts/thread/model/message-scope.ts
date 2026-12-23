import { createContext, useContext, type RefObject } from 'react';
import type {
  GetThreadResponseDto,
  ImageMessageContentResponseDto,
  TextMessageContentResponseDto,
} from '@ayunis/api-client/schemas';
import type { AgentRunUnit } from '#/widgets/timeline/index.ts';

type Message = GetThreadResponseDto['messages'][number];
type MessageContent = Message['content'][number];

/** A prompt the user sent, or one still on its way. */
export interface UserMessageScope {
  readonly role: 'user';
  readonly key: string;
  readonly threadId: string;
  readonly message: Message;
  readonly status: 'pending' | 'complete';
  readonly isFirstUserTurn: boolean;
  /** False while a run would overwrite what the chat shows. */
  readonly canEdit: boolean;
  /** Resolves whether the new text was saved. */
  readonly edit: (messageId: string, text: string) => Promise<boolean>;
}

/** A reminder the system sent to an unattended routine run. */
export interface SystemMessageScope {
  readonly role: 'system';
  readonly key: string;
  readonly message: Message;
  readonly status: 'complete';
  readonly isFirstUserTurn: boolean;
}

/** One answer: the assistant's messages of a run, grouped. */
export interface AssistantMessageScope {
  readonly role: 'assistant';
  readonly key: string;
  readonly threadId: string;
  readonly unit: AgentRunUnit;
  readonly status: 'streaming' | 'complete';
  /** Follows another answer directly, without a prompt between them. */
  readonly isGrouped: boolean;
  /** The answer's content, which copy and read aloud take their text from. */
  readonly contentRef: RefObject<HTMLDivElement | null>;
  /** Set only on the last answer, which may be regenerated. */
  readonly regenerate?: () => void;
  readonly canRegenerate: boolean;
}

export type MessageScope =
  UserMessageScope | SystemMessageScope | AssistantMessageScope;

export const MessageScopeContext = createContext<MessageScope | null>(null);

export function useMessageScope(): MessageScope {
  const scope = useContext(MessageScopeContext);
  if (!scope) throw new Error('Render the part inside Thread.Messages');
  return scope;
}

/** What a message composition can read about the message it renders. */
export interface MessageState {
  readonly role: MessageScope['role'];
  readonly key: string;
  readonly status: MessageScope['status'];
  /** The chat's first prompt or reminder, sent or on its way. */
  readonly isFirstUserTurn: boolean;
}

export function useMessage(): MessageState {
  const scope = useMessageScope();
  return {
    role: scope.role,
    key: scope.key,
    status: scope.status,
    isFirstUserTurn: scope.role !== 'assistant' && scope.isFirstUserTurn,
  };
}

function isText(
  content: MessageContent,
): content is TextMessageContentResponseDto {
  return content.type === 'text';
}

function isImage(
  content: MessageContent,
): content is ImageMessageContentResponseDto {
  return content.type === 'image';
}

/** A prompt's texts, without the skill instructions sent along. */
export function messageTexts(message: Message) {
  return message.content
    .filter(isText)
    .filter((content) => !content.isSkillInstruction);
}

export function messageImages(message: Message) {
  return message.content.filter(isImage);
}

/** A message that only reminds an unattended run, shown as a notice. */
export function isNudge(message: Message): boolean {
  const texts = messageTexts(message);
  return (
    messageImages(message).length === 0 &&
    texts.length > 0 &&
    texts.every((content) => content.isNudge)
  );
}
