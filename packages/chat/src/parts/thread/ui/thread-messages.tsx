import {
  memo,
  useMemo,
  useRef,
  type ComponentType,
  type ReactNode,
} from 'react';
import type { GetThreadResponseDto } from '@ayunis/api-client/schemas';
import { cn } from '@ayunis/ui/lib/cn';
import {
  useEditMessage,
  useMessageRequest,
  useSourceProcessingProgress,
  useThread,
  type ConversationThreadState,
} from '#/engine/index.ts';
import { MessageRequestContext } from '#/shared/model/message-request.ts';
import { ToolCallResultContext } from '#/shared/model/tool-call-result.ts';
import {
  AgentRunTimeline,
  sourceProcessingRun,
  sourceProcessingSteps,
  ToolCallConfirmationContext,
  useRenderUnits,
  useTimelinePresentation,
  useToolCallDecisions,
  type AgentRunUnit,
  type RenderUnit,
} from '#/widgets/timeline/index.ts';
import {
  isNudge,
  MessageScopeContext,
  type AssistantMessageScope,
  type MessageScope,
  type UserMessageScope,
} from '#/parts/thread/model/message-scope.ts';
import { useThreadEvents } from '#/parts/thread/model/thread-events.ts';
import {
  AssistantMessage,
  SystemMessage,
  UserMessage,
} from './default-messages';
import { Status } from './message-parts';

type Message = GetThreadResponseDto['messages'][number];

/** How each kind of message is composed; the chat's own by default. */
export interface MessageComponents {
  readonly UserMessage?: ComponentType;
  readonly AssistantMessage?: ComponentType;
  readonly SystemMessage?: ComponentType;
}

interface MessagesProps {
  readonly className?: string;
  readonly components?: MessageComponents;
}

/**
 * The thread's messages, each in its own scope for the `Message` parts,
 * then what is on its way: the sent prompt, files it waits for, and the
 * start of the answer.
 */
export function Messages(props: MessagesProps) {
  const thread = useThread();
  if (thread.kind !== 'thread') return null;
  return <ThreadMessages {...props} thread={thread} />;
}

/** Shows its children only while the thread has no message. */
export function Empty({ children }: Readonly<{ children?: ReactNode }>) {
  const thread = useThread();
  if (thread.kind === 'new' && thread.status === 'idle') return children;
  if (thread.kind !== 'thread') return null;
  const empty =
    thread.messages.length === 0 && thread.pendingSubmission === null;
  return empty ? children : null;
}

function useProcessingActivity(thread: ConversationThreadState) {
  const progress = useSourceProcessingProgress(
    thread.threadId,
    thread.hasProcessingSources,
  );
  const steps = sourceProcessingSteps(thread.thread.sources, progress.data);
  return steps.length > 0 ? sourceProcessingRun(steps) : undefined;
}

function useToolResultSubmission(thread: ConversationThreadState) {
  const canSubmit = !thread.isStreaming && !thread.isCheckingForRun;
  const { submitToolResult } = thread;
  return useMemo(
    () => ({
      canSubmit,
      submit: (call: Parameters<typeof submitToolResult>[0], result: string) =>
        void submitToolResult(call, result),
    }),
    [canSubmit, submitToolResult],
  );
}

function ThreadMessages({
  thread,
  className,
  components,
}: MessagesProps & { readonly thread: ConversationThreadState }) {
  const idle = !thread.isStreaming && !thread.isCheckingForRun;
  const confirmation = useToolCallDecisions({
    messages: thread.messages,
    isStreaming: !idle,
    sendDecisions: thread.decide,
  });
  const toolResults = useToolResultSubmission(thread);
  const messageRequest = useMessageRequest(thread.threadId);
  return (
    <ToolCallConfirmationContext.Provider value={confirmation}>
      <ToolCallResultContext.Provider value={toolResults}>
        <MessageRequestContext.Provider value={messageRequest}>
          <MessageList
            thread={thread}
            className={className}
            components={components}
          />
        </MessageRequestContext.Provider>
      </ToolCallResultContext.Provider>
    </ToolCallConfirmationContext.Provider>
  );
}

/** The answer that may be regenerated: it follows a prompt and ends the chat. */
function lastAnswerUnit(
  units: readonly RenderUnit[],
  pendingSubmission: string | null,
): AgentRunUnit | undefined {
  const last = units.at(-1);
  if (pendingSubmission !== null || last?.kind !== 'agent-run') return;
  return units.some((unit) => unit.kind === 'user') ? last : undefined;
}

function useMessageList(thread: ConversationThreadState) {
  const { toolCards } = useTimelinePresentation();
  const units = useRenderUnits(thread.messages, {
    isStreaming: thread.isStreaming,
    hasPendingUserTurn: thread.pendingSubmission !== null,
    toolCards,
  });
  const settled =
    !thread.isStreaming &&
    !thread.isCheckingForRun &&
    thread.pendingSubmission === null;
  return {
    units,
    firstUser: units.findIndex((unit) => unit.kind === 'user'),
    lastAnswer: lastAnswerUnit(units, thread.pendingSubmission),
    canEdit: settled,
    canRegenerate: settled && !thread.hasProcessingSources,
    edit: useEditMessage(thread.threadId),
  };
}

interface PromptComponents {
  readonly User: ComponentType;
  readonly System: ComponentType;
}

function MessageList({
  thread,
  className,
  components,
}: MessagesProps & { readonly thread: ConversationThreadState }) {
  const list = useMessageList(thread);
  const { units, firstUser } = list;
  const User = components?.UserMessage ?? UserMessage;
  const System = components?.SystemMessage ?? SystemMessage;
  return (
    <div
      className={cn('p-4 pb-8', className)}
      data-streaming={thread.isStreaming}
    >
      {units.map((unit, index) =>
        unit.kind === 'user' ? (
          <PromptScope
            key={unit.key}
            message={unit.message}
            threadId={thread.threadId}
            isFirstUserTurn={index === firstUser}
            canEdit={list.canEdit}
            edit={list.edit}
            User={User}
            System={System}
          />
        ) : (
          <AnswerScope
            key={unit.key}
            unit={unit}
            threadId={thread.threadId}
            isGrouped={units[index - 1]?.kind === 'agent-run'}
            {...regenerateProps(unit === list.lastAnswer, thread, list)}
            Component={components?.AssistantMessage ?? AssistantMessage}
          />
        ),
      )}
      <PendingTurn thread={thread} list={list} User={User} System={System} />
    </div>
  );
}

/** Only the last answer gets them, so the other answers keep their props. */
function regenerateProps(
  isLastAnswer: boolean,
  thread: ConversationThreadState,
  list: ReturnType<typeof useMessageList>,
) {
  return {
    regenerate: isLastAnswer ? thread.regenerate : undefined,
    canRegenerate: !isLastAnswer || list.canRegenerate,
  };
}

type PendingProps = Readonly<
  PromptComponents & {
    thread: ConversationThreadState;
    list: ReturnType<typeof useMessageList>;
  }
>;

/** What is on its way: the sent prompt, the files it waits for, the answer's start. */
function PendingTurn({ thread, list, ...components }: PendingProps) {
  const processing = useProcessingActivity(thread);
  const { onOpenArtifact } = useThreadEvents();
  const { pendingSubmission } = thread;
  const waiting = pendingSubmission !== null && processing;
  const answerPending =
    pendingSubmission !== null ||
    (thread.isStreaming && list.units.at(-1)?.kind === 'user');
  return (
    <>
      <PendingPrompt thread={thread} list={list} {...components} />
      {waiting && (
        <div className="mt-4 max-w-2xl">
          <AgentRunTimeline
            unit={waiting}
            threadId={thread.threadId}
            onOpenArtifact={onOpenArtifact}
          />
        </div>
      )}
      {answerPending && !waiting && !thread.hasProcessingSources && (
        <Status className="mt-4" />
      )}
    </>
  );
}

function PendingPrompt({ thread, list, ...components }: PendingProps) {
  const { pendingSubmission } = thread;
  const pending = useMemo(
    () =>
      pendingSubmission === null ? null : pendingMessage(pendingSubmission),
    [pendingSubmission],
  );
  if (!pending) return null;
  return (
    <div data-testid="pending-user-message">
      <PromptScope
        message={pending}
        threadId={thread.threadId}
        status="pending"
        isFirstUserTurn={list.firstUser === -1}
        canEdit={list.canEdit}
        edit={list.edit}
        {...components}
      />
    </div>
  );
}

function pendingMessage(text: string): Message {
  return {
    id: 'pending-user-message',
    role: 'user',
    content: [{ type: 'text', text }],
    createdAt: new Date().toISOString(),
  } as unknown as Message;
}

const PromptScope = memo(function PromptScope({
  message,
  threadId,
  status = 'complete',
  isFirstUserTurn,
  canEdit,
  edit,
  User,
  System,
}: Readonly<
  Omit<UserMessageScope, 'role' | 'key' | 'status'> &
    PromptComponents & { status?: UserMessageScope['status'] }
>) {
  const scope = useMemo<MessageScope | null>(() => {
    if (message.role !== 'user' && message.role !== 'system') return null;
    if (isNudge(message)) {
      return {
        role: 'system',
        key: message.id,
        message,
        status: 'complete',
        isFirstUserTurn,
      };
    }
    return {
      role: 'user',
      key: message.id,
      threadId,
      message,
      status,
      isFirstUserTurn,
      canEdit,
      edit,
    };
  }, [message, threadId, status, isFirstUserTurn, canEdit, edit]);
  if (!scope) return null;
  const Component = scope.role === 'system' ? System : User;
  return (
    <MessageScopeContext.Provider value={scope}>
      <Component />
    </MessageScopeContext.Provider>
  );
});

const AnswerScope = memo(function AnswerScope({
  unit,
  threadId,
  isGrouped,
  regenerate,
  canRegenerate,
  Component,
}: Readonly<
  Pick<
    AssistantMessageScope,
    'unit' | 'threadId' | 'isGrouped' | 'regenerate' | 'canRegenerate'
  > & { Component: ComponentType }
>) {
  const contentRef = useRef<HTMLDivElement>(null);
  const scope = useMemo<AssistantMessageScope>(
    () => ({
      role: 'assistant',
      key: unit.key,
      threadId,
      unit,
      status: unit.isStreaming ? 'streaming' : 'complete',
      isGrouped,
      contentRef,
      regenerate,
      canRegenerate,
    }),
    [unit, threadId, isGrouped, regenerate, canRegenerate],
  );
  return (
    <MessageScopeContext.Provider value={scope}>
      <Component />
    </MessageScopeContext.Provider>
  );
});
