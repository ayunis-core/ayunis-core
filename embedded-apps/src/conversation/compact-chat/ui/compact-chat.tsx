import { useEffect, useEffectEvent, useState, type ReactNode } from 'react';
import { QueryClientProvider } from '@tanstack/react-query';
import { getThreadsControllerFindOneQueryKey } from '@/shared/api/endpoints';
import type {
  ChatConfig,
  ChatEvents,
  ChatStarted,
} from '@/conversation/shared/config/chat-config.ts';
import { Conversation } from '@/conversation/screens/conversation/index.ts';
import { History } from '@/conversation/screens/history/index.ts';
import {
  NewChat,
  stopChatStart,
  type NewChatContent,
} from '@/conversation/screens/new-chat/index.ts';
import {
  DEFAULT_DRAFT_KEY,
  useCompactNavigation,
  type CompactChatNavigation,
  type CompactChatView,
} from '@/conversation/compact-chat/model/compact-navigation.ts';
import {
  createCompactSession,
  type CompactChatSession,
} from '@/conversation/compact-chat/model/compact-session.ts';

export interface CompactChatIntegrations<Context, Outcome> extends Pick<
  ChatConfig<Context, Outcome>,
  'clientTools' | 'toolCards'
> {
  readonly events?: Pick<ChatEvents, 'onThreadCreating' | 'onThreadState'>;
  readonly canOpenStartedChat?: (draftKey: string) => boolean;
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
  readonly initialDraftKey?: string;
  readonly draftKeyForNewChat?: () => string;
  readonly resumeDraftFromHistory?: boolean;
  readonly onSessionEnd?: () => void;
}

type Runtime = ReturnType<typeof createCompactSession>;

/** One cache, draft store and run lifecycle for a signed-in compact pane. */
export function CompactChat<Context, Outcome>(
  props: CompactChatProps<Context, Outcome>,
) {
  return <SignedInChat key={props.session.key} {...props} />;
}

function useSessionCleanup(
  session: CompactChatSession,
  runtime: Runtime,
  onSessionEnd?: () => void,
) {
  const { onEnd } = session;
  const end = useEffectEvent(() => {
    runtime.reset();
    onSessionEnd?.();
  });
  useEffect(() => onEnd(() => end()), [onEnd]);
  useEffect(() => () => runtime.reset(), [runtime]);
}

function SignedInChat<Context, Outcome>(
  props: CompactChatProps<Context, Outcome>,
) {
  const [runtime] = useState(() => createCompactSession(props.session.fetch));
  useSessionCleanup(props.session, runtime, props.onSessionEnd);
  return (
    <QueryClientProvider client={runtime.queryClient}>
      <CompactChatBody {...props} runtime={runtime} />
    </QueryClientProvider>
  );
}

function stopCurrentStart(
  lifecycle: Runtime['lifecycle'],
  view: CompactChatView,
) {
  if (view.kind === 'new') stopChatStart(lifecycle, view.draftKey);
}

function useCompactChat<Context, Outcome>(
  {
    session,
    initialDraftKey,
    draftKeyForNewChat,
    resumeDraftFromHistory,
  }: CompactChatProps<Context, Outcome>,
  runtime: Runtime,
) {
  const { view, controller } = useCompactNavigation(initialDraftKey);
  const { navigation } = controller;
  const [failedView, setFailedView] = useState<CompactChatView>();
  const [historyEmpty, setHistoryEmpty] = useState(false);
  const onError = () => setFailedView(view);
  const signOut = () => void session.signOut().catch(onError);
  const draftKey = () =>
    draftKeyForNewChat?.() ?? initialDraftKey ?? DEFAULT_DRAFT_KEY;
  const backToStart = () => navigation.startNewChat(draftKey());
  const newChat = () => {
    stopCurrentStart(runtime.lifecycle, controller.current());
    const target = draftKey();
    stopChatStart(runtime.lifecycle, target);
    runtime.drafts.write(target, '');
    navigation.startNewChat(target);
  };
  const showHistory = () => {
    stopCurrentStart(runtime.lifecycle, controller.current());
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
  }: Pick<CompactChatProps<Context, Outcome>, 'session' | 'acquireMicrophone'>,
  runtime: Runtime,
  controls: Controls,
  integration?: CompactChatIntegrations<Context, Outcome>,
): ChatConfig<Context, Outcome> {
  const { view, controller, navigation } = controls;
  return {
    sessionKey: session.key,
    transport: runtime.transport,
    acquireMicrophone,
    layout: 'narrow',
    drafts: runtime.drafts,
    clientTools: integration?.clientTools,
    toolCards: integration?.toolCards,
    newChat: { start: controls.newChat },
    events: {
      ...integration?.events,
      onNewChat: controls.onNewChat,
      onThreadStarted: ({ thread }: ChatStarted) => {
        runtime.queryClient.setQueryData(
          getThreadsControllerFindOneQueryKey(thread.id),
          thread,
        );
        const current = controller.current();
        if (
          view.kind !== 'new' ||
          current.kind !== 'new' ||
          current.draftKey !== view.draftKey
        )
          return;
        if (integration?.canOpenStartedChat?.(view.draftKey) === false) return;
        navigation.openThread(thread.id);
      },
      onThreadDeleted: (threadId) => {
        const current = controller.current();
        if (current.kind === 'thread' && current.threadId === threadId)
          controls.showHistory();
      },
      onRunSettled: runtime.refreshThread,
      onUnauthorized: controls.signOut,
      onError: controls.onError,
    },
  };
}

function CompactChatBody<Context, Outcome>(
  props: CompactChatProps<Context, Outcome> & { readonly runtime: Runtime },
) {
  const { runtime, frame, content } = props;
  const controls = useCompactChat(props, runtime);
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
    threadExists: runtime.threadExists,
    renderScreen(integration) {
      return (
        <CompactScreen
          config={compactConfig(props, runtime, controls, integration)}
          content={content}
          controls={controls}
          lifecycle={runtime.lifecycle}
        />
      );
    },
  });
}

function CompactScreen<Context, Outcome>({
  config,
  content,
  controls,
  lifecycle,
}: Readonly<{
  config: ChatConfig<Context, Outcome>;
  content: NewChatContent;
  controls: Controls;
  lifecycle: Runtime['lifecycle'];
}>) {
  const { view, navigation } = controls;
  if (view.kind === 'history') {
    return (
      <History
        config={config}
        lifecycle={lifecycle}
        onSelect={navigation.openThread}
        onEmptyChange={controls.setHistoryEmpty}
      />
    );
  }
  if (view.kind === 'thread') {
    return (
      <Conversation
        config={config}
        lifecycle={lifecycle}
        threadId={view.threadId}
      />
    );
  }
  return (
    <NewChat
      key={view.revision}
      config={config}
      lifecycle={lifecycle}
      content={content}
      draftKey={view.draftKey}
    />
  );
}
