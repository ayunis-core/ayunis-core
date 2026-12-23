import { useEffect, useEffectEvent, useState, type ReactNode } from 'react';
import { QueryClientProvider } from '@tanstack/react-query';
import type { ChatConfig, ChatEvents } from '#/shared/config/chat-config.ts';
import {
  useChatRuntime,
  type ChatCreatedThread,
  type ChatRuntime,
} from '#/engine/index.ts';
import { Conversation } from '#/screens/conversation/index.ts';
import { History } from '#/screens/history/index.ts';
import { NewChat, type NewChatContent } from '#/screens/new-chat/index.ts';
import {
  NEW_CHAT_DRAFT_KEY,
  useCompactNavigation,
  type CompactChatNavigation,
  type CompactChatView,
} from '#/compact-chat/model/compact-navigation.ts';
import {
  createCompactSession,
  type CompactChatSession,
} from '#/compact-chat/model/compact-session.ts';

export interface CompactChatIntegrations<Context, Outcome> extends Pick<
  ChatConfig<Context, Outcome>,
  'clientTools' | 'toolCards'
> {
  readonly events?: Pick<ChatEvents, 'onThreadState'>;
}

export interface CompactChatFrameProps<Context = unknown, Outcome = unknown> {
  readonly view: CompactChatView;
  readonly error: boolean;
  readonly historyEmpty: boolean;
  readonly navigation: CompactChatNavigation;
  /** False only for a confirmed 404. Transient failures retain host associations. */
  readonly threadExists: (threadId: string) => Promise<boolean>;
  /** Explicit New Chat action. Cancels a pending start and clears the target draft. */
  readonly newChat: () => void;
  readonly backToStart: () => void;
  readonly showHistory: () => void;
  readonly signOut: () => void;
  readonly dismissError: () => void;
  /** Renders the package-selected screen inside the host's outer frame. */
  readonly renderScreen: (
    integrations?: CompactChatIntegrations<Context, Outcome>,
  ) => ReactNode;
}

export interface CompactChatProps<Context = unknown, Outcome = unknown> {
  readonly session: CompactChatSession;
  readonly content: NewChatContent;
  readonly frame: (props: CompactChatFrameProps<Context, Outcome>) => ReactNode;
  readonly acquireMicrophone?: NonNullable<
    ChatConfig<Context, Outcome>['acquireMicrophone']
  >;
  /** Captured when the user sends; the run's client tools receive it. */
  readonly messageContext?: () => unknown;
  readonly resumeDraftFromHistory?: boolean;
  readonly onSessionEnd?: () => void;
}

type Pane = ReturnType<typeof createCompactSession>;

/**
 * A signed-in compact pane on the session of the surrounding
 * `ChatRuntimeProvider`, with its own cache.
 */
export function CompactChat<Context, Outcome>(
  props: CompactChatProps<Context, Outcome>,
) {
  return <SignedInChat key={props.session.key} {...props} />;
}

function useSessionCleanup(
  session: CompactChatSession,
  pane: Pane,
  onSessionEnd?: () => void,
) {
  const { onEnd } = session;
  const end = useEffectEvent(() => {
    pane.reset();
    onSessionEnd?.();
  });
  useEffect(() => onEnd(() => end()), [onEnd]);
  useEffect(() => () => pane.reset(), [pane]);
}

function SignedInChat<Context, Outcome>(
  props: CompactChatProps<Context, Outcome>,
) {
  const runtime = useChatRuntime();
  const [pane] = useState(() => createCompactSession(runtime));
  useSessionCleanup(props.session, pane, props.onSessionEnd);
  return (
    <QueryClientProvider client={pane.queryClient}>
      <CompactChatBody {...props} pane={pane} />
    </QueryClientProvider>
  );
}

/** Leaving the new chat stops creating it; a created chat keeps its run. */
function stopCurrentStart(runtime: ChatRuntime, view: CompactChatView) {
  if (view.kind === 'new') runtime.newThreads.stopCreating();
}

function useCompactChat<Context, Outcome>(
  { session, resumeDraftFromHistory }: CompactChatProps<Context, Outcome>,
  { runtime }: Pane,
) {
  const { view, controller } = useCompactNavigation();
  const { navigation } = controller;
  const [failedView, setFailedView] = useState<CompactChatView>();
  const [historyEmpty, setHistoryEmpty] = useState(false);
  const onError = () => setFailedView(view);
  const signOut = () => void session.signOut().catch(onError);
  const backToStart = () => navigation.startNewChat();
  const newChat = () => {
    stopCurrentStart(runtime, controller.current());
    runtime.drafts.write(NEW_CHAT_DRAFT_KEY, '');
    navigation.startNewChat();
  };
  const showHistory = () => {
    stopCurrentStart(runtime, controller.current());
    setHistoryEmpty(false);
    controller.showHistory();
  };
  return {
    view,
    controller,
    navigation,
    onError,
    signOut,
    newChat,
    showHistory,
    historyEmpty,
    setHistoryEmpty,
    error: failedView === view,
    dismissError: () => setFailedView(undefined),
    backToStart,
    onNewChat:
      view.kind === 'history' && resumeDraftFromHistory ? backToStart : newChat,
  };
}

type Controls = ReturnType<typeof useCompactChat>;

function compactConfig<Context, Outcome>(
  {
    session,
    acquireMicrophone,
    messageContext,
  }: Pick<
    CompactChatProps<Context, Outcome>,
    'session' | 'acquireMicrophone' | 'messageContext'
  >,
  pane: Pane,
  controls: Controls,
  integration?: CompactChatIntegrations<Context, Outcome>,
): ChatConfig<Context, Outcome> {
  const { controller, navigation } = controls;
  return {
    sessionKey: session.key,
    acquireMicrophone,
    layout: 'narrow',
    messageContext,
    clientTools: integration?.clientTools,
    toolCards: integration?.toolCards,
    newChat: { start: controls.newChat },
    events: {
      ...integration?.events,
      onNewChat: controls.onNewChat,
      onThreadCreated: ({ thread }: ChatCreatedThread) => {
        pane.queryClient.setQueryData(
          pane.runtime.client.keys.thread(thread.id),
          thread,
        );
        if (controller.current().kind === 'new') {
          navigation.openThread(thread.id);
        }
      },
      onThreadDeleted: (threadId) => {
        const current = controller.current();
        if (current.kind === 'thread' && current.threadId === threadId)
          controls.showHistory();
      },
      onRunSettled: pane.refreshThread,
      onUnauthorized: controls.signOut,
      onError: controls.onError,
    },
  };
}

function CompactChatBody<Context, Outcome>(
  props: CompactChatProps<Context, Outcome> & { readonly pane: Pane },
) {
  const { pane, frame, content } = props;
  const controls = useCompactChat(props, pane);
  return frame({
    view: controls.view,
    error: controls.error,
    historyEmpty: controls.historyEmpty,
    navigation: controls.navigation,
    newChat: controls.newChat,
    backToStart: controls.backToStart,
    showHistory: controls.showHistory,
    signOut: controls.signOut,
    dismissError: controls.dismissError,
    threadExists: pane.threadExists,
    renderScreen(integration) {
      return (
        <CompactScreen
          config={compactConfig(props, pane, controls, integration)}
          content={content}
          controls={controls}
        />
      );
    },
  });
}

function CompactScreen<Context, Outcome>({
  config,
  content,
  controls,
}: Readonly<{
  config: ChatConfig<Context, Outcome>;
  content: NewChatContent;
  controls: Controls;
}>) {
  const { view, navigation } = controls;
  if (view.kind === 'history') {
    return (
      <History
        config={config}
        onSelect={navigation.openThread}
        onEmptyChange={controls.setHistoryEmpty}
      />
    );
  }
  if (view.kind === 'thread') {
    return <Conversation config={config} threadId={view.threadId} />;
  }
  return (
    <NewChat
      key={view.revision}
      config={config}
      content={content}
      draftKey={NEW_CHAT_DRAFT_KEY}
    />
  );
}
