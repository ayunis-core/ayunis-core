import type { ComponentType, ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import {
  ThreadProvider,
  useThread,
  type ChatThreadState,
  type ConversationThreadState,
  type ThreadRunEvents,
} from '@ayunis/chat/engine';
import type { ClientToolDispatch } from '@ayunis/chat/runs';
import type { ClientToolRegistration } from '@ayunis/chat/tool-cards';
import {
  Notices,
  Thread,
  useThreadModel,
  type ThreadRootProps,
} from '@ayunis/chat/ui';
import { Button } from '@ayunis/ui/components/button';
import { PaneComposer } from './chat-pane-composer';
import { ConversationHeader } from './chat-pane-conversation-header';

/** What an app adds to a chat: the tools its messages run and their cards. */
export interface OfficeChatTools<Context = unknown, Outcome = unknown> {
  readonly clientTools?: ClientToolDispatch<
    Context,
    Outcome,
    ClientToolRegistration<Context, Outcome>
  >;
  readonly toolCards?: ThreadRootProps['toolCards'];
  /** The open chat's live messages and masks, e.g. for its tools. */
  readonly onThreadState?: (thread: ChatThreadState) => void;
}

/** Renders an open chat with the tools the app has for that chat. */
export interface OfficeThreadToolsProps<Context = unknown, Outcome = unknown> {
  readonly threadId: string;
  readonly children: (tools: OfficeChatTools<Context, Outcome>) => ReactNode;
}

export type OfficeThreadTools<Context, Outcome> = ComponentType<
  OfficeThreadToolsProps<Context, Outcome>
>;

export interface ConversationViewProps<Context, Outcome> {
  readonly testIdPrefix: string;
  readonly threadId: string;
  readonly tools?: OfficeChatTools<Context, Outcome>;
  readonly ThreadTools?: OfficeThreadTools<Context, Outcome>;
  readonly messageContext?: () => unknown;
  readonly events: Omit<ThreadRunEvents, 'onThreadState'>;
  readonly onNewChat: () => void;
  readonly onThreadDeleted: (threadId: string) => void;
}

type ScreenActions = Pick<
  ConversationViewProps<unknown, unknown>,
  'onNewChat' | 'onThreadDeleted'
>;

/** An open chat: its header, messages and composer, with the app's tools. */
export function ConversationView<Context, Outcome>(
  props: ConversationViewProps<Context, Outcome>,
) {
  const { ThreadTools, threadId } = props;
  return (
    <div
      className="min-h-0 flex-1"
      data-testid={`${props.testIdPrefix}-conversation`}
    >
      {ThreadTools ? (
        <ThreadTools threadId={threadId}>
          {(tools) => (
            <Conversation {...props} tools={{ ...props.tools, ...tools }} />
          )}
        </ThreadTools>
      ) : (
        <Conversation {...props} />
      )}
    </div>
  );
}

function Conversation<Context, Outcome>({
  threadId,
  tools,
  messageContext,
  events,
  onNewChat,
  onThreadDeleted,
}: ConversationViewProps<Context, Outcome>) {
  return (
    <ThreadProvider
      threadId={threadId}
      clientTools={tools?.clientTools}
      events={{ ...events, onThreadState: tools?.onThreadState }}
      messageContext={messageContext}
    >
      <ConversationScreen
        tools={tools}
        actions={{ onNewChat, onThreadDeleted }}
      />
    </ThreadProvider>
  );
}

function ConversationScreen<Context, Outcome>({
  tools,
  actions,
}: Readonly<{
  tools?: OfficeChatTools<Context, Outcome>;
  actions: ScreenActions;
}>) {
  const thread = useThread();
  if (thread.kind === 'thread') {
    return (
      <ConversationThread tools={tools} actions={actions} thread={thread} />
    );
  }
  if (thread.kind === 'loading' && thread.failed) {
    return <ConversationLoadError onRetry={thread.retry} />;
  }
  return <ConversationLoading />;
}

function ConversationThread<Context, Outcome>({
  tools,
  actions,
  thread,
}: Readonly<{
  tools?: OfficeChatTools<Context, Outcome>;
  actions: ScreenActions;
  thread: ConversationThreadState;
}>) {
  return (
    <Thread.Root
      toolCards={tools?.toolCards}
      clientTools={tools?.clientTools?.registry}
    >
      <Thread.Viewport>
        <Thread.Messages />
      </Thread.Viewport>
      <Thread.Header>
        <ConversationHeader
          title={thread.title}
          onNewChat={actions.onNewChat}
          onThreadDeleted={actions.onThreadDeleted}
        />
      </Thread.Header>
      <Thread.Footer>
        <Thread.ScrollToBottom />
        <ConversationComposer onNewChat={actions.onNewChat} />
      </Thread.Footer>
    </Thread.Root>
  );
}

/**
 * The composer with its notices, or the offer of a new chat when the chat's
 * model is no longer available.
 */
function ConversationComposer({
  onNewChat,
}: Readonly<{ onNewChat: () => void }>) {
  const { t } = useTranslation('chat');
  const { unavailable } = useThreadModel();
  if (unavailable) {
    return <Notices.UnavailableModel onNewChat={onNewChat} />;
  }
  return (
    <>
      <p className="mb-2 text-center text-xs text-muted-foreground">
        {t('chat.inputDisclaimer')}
      </p>
      <Notices.AcademyGate className="mb-2" />
      <Notices.ProviderFault />
      <PaneComposer />
    </>
  );
}

function ConversationLoading() {
  const { t } = useTranslation('chat');
  return (
    <p role="status" className="p-4">
      {t('chat.conversation.loading')}
    </p>
  );
}

function ConversationLoadError({ onRetry }: Readonly<{ onRetry: () => void }>) {
  const { t } = useTranslation('chat');
  return (
    <div className="space-y-2 p-4">
      <p role="alert" className="text-sm text-destructive">
        {t('chat.conversation.loadFailed')}
      </p>
      <Button
        type="button"
        variant="outline"
        size="sm"
        onClick={onRetry}
        data-testid="chat-thread-retry"
      >
        {t('chat.conversation.retry')}
      </Button>
    </div>
  );
}
