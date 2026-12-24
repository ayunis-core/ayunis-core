import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { QueryClientProvider } from '@tanstack/react-query';
import { SurfaceScope, type MeResponseDto } from '@ayunis/api-client/schemas';
import {
  ChatRuntimeProvider,
  type ChatCreatedThread,
} from '@ayunis/chat/engine';
import { Notices } from '@ayunis/chat/ui';
import { createUserChatClient } from '@ayunis/chat/user-client';
import { Button } from '@ayunis/ui/components/button';
import { Toaster } from '@ayunis/ui/components/sonner';
import {
  ConversationView,
  type OfficeChatTools,
  type OfficeThreadTools,
} from './chat-pane-conversation';
import { HistoryView } from './chat-pane-history';
import {
  useChatPaneNavigation,
  type ChatPaneView,
} from './chat-pane-navigation';
import { NewChatView } from './chat-pane-new-chat';
import { useChatPaneSession, type ChatPaneSession } from './chat-pane-session';
import { storedPaneTheme, usePaneTheme } from './chat-pane-theme';
import type { OfficeAddinSession } from './session';

export type {
  OfficeChatTools,
  OfficeThreadTools,
  OfficeThreadToolsProps,
} from './chat-pane-conversation';

export interface OfficeChatPaneProps<Context, Outcome> {
  readonly user: MeResponseDto;
  readonly session: OfficeAddinSession;
  /** Changes with the principal and the session generation. */
  readonly sessionKey: string;
  /** Prefixes the screens' test ids, e.g. `outlook` for `outlook-new-chat`. */
  readonly testIdPrefix: string;
  readonly greeting: string;
  /** Each sends itself as the first message. */
  readonly starterPrompts: readonly string[];
  /** The current item, captured when the user sends; the run's tools receive it. */
  readonly messageContext?: () => unknown;
  /** The tools of every chat. */
  readonly tools?: OfficeChatTools<Context, Outcome>;
  /** The tools of a chat when they depend on the chat; added to `tools`. */
  readonly ThreadTools?: OfficeThreadTools<Context, Outcome>;
  /** Drops what the app keeps for the session once it ends. */
  readonly onSessionEnd?: () => void;
}

const chatClient = createUserChatClient();

/**
 * The chat of an Office add-in: one new chat, the session's chats and an
 * open chat, under the pane's heading. Apps add only their tools, starters,
 * greeting and the current item.
 */
export function OfficeChatPane<Context, Outcome>(
  props: OfficeChatPaneProps<Context, Outcome>,
) {
  usePaneTheme();
  return (
    <>
      <Toaster theme={storedPaneTheme()} />
      {props.user.scopes.includes(SurfaceScope.chat) ? (
        <ChatRuntimeProvider key={props.sessionKey} client={chatClient}>
          <Notices.Outlet />
          <SignedInPane {...props} />
        </ChatRuntimeProvider>
      ) : (
        <ChatUnavailable session={props.session} />
      )}
    </>
  );
}

function ChatUnavailable({
  session,
}: Readonly<{ session: OfficeAddinSession }>) {
  const { t } = useTranslation(['officeAddin', 'chats']);
  return (
    <div className="space-y-2 p-4">
      <p role="alert">{t('chatPane.unavailable')}</p>
      <Button
        type="button"
        variant="outline"
        onClick={() => void session.signOut().catch(() => undefined)}
      >
        {t('chats:page.embedded.signOut')}
      </Button>
    </div>
  );
}

function SignedInPane<Context, Outcome>(
  props: OfficeChatPaneProps<Context, Outcome>,
) {
  const pane = useChatPaneSession(props.session, props.onSessionEnd);
  return (
    <QueryClientProvider client={pane.queryClient}>
      <PaneScreens {...props} pane={pane} />
    </QueryClientProvider>
  );
}

function RequestFailed({ onDismiss }: Readonly<{ onDismiss: () => void }>) {
  const { t } = useTranslation('officeAddin');
  return (
    <div className="z-20 flex items-center justify-between gap-2 px-3 py-1">
      <p role="alert" className="text-sm text-destructive">
        {t('chatPane.requestFailed')}
      </p>
      <Button type="button" variant="ghost" size="sm" onClick={onDismiss}>
        {t('chatPane.dismiss')}
      </Button>
    </div>
  );
}

function usePaneControls(
  session: OfficeAddinSession,
  { runtime, queryClient }: ChatPaneSession,
) {
  const { view, navigation } = useChatPaneNavigation(runtime);
  const [failedView, setFailedView] = useState<ChatPaneView>();
  const onError = () => setFailedView(view);
  return {
    view,
    navigation,
    onError,
    error: failedView === view,
    dismissError: () => setFailedView(undefined),
    signOut: () => void session.signOut().catch(onError),
    onThreadCreated: ({ thread }: ChatCreatedThread) => {
      queryClient.setQueryData(runtime.client.keys.thread(thread.id), thread);
      if (navigation.current().kind === 'new') navigation.openThread(thread.id);
    },
    onThreadDeleted: (threadId: string) => {
      const current = navigation.current();
      if (current.kind === 'thread' && current.threadId === threadId)
        navigation.showHistory();
    },
  };
}

function PaneScreens<Context, Outcome>(
  props: OfficeChatPaneProps<Context, Outcome> & {
    readonly pane: ChatPaneSession;
  },
) {
  const controls = usePaneControls(props.session, props.pane);
  return (
    <div className="flex h-full min-h-0 flex-col bg-background">
      {controls.error && <RequestFailed onDismiss={controls.dismissError} />}
      <div className="relative flex min-h-0 flex-1 flex-col">
        <PaneScreen {...props} controls={controls} />
      </div>
    </div>
  );
}

type PaneScreenProps<Context, Outcome> = OfficeChatPaneProps<
  Context,
  Outcome
> & {
  readonly pane: ChatPaneSession;
  readonly controls: ReturnType<typeof usePaneControls>;
};

function PaneScreen<Context, Outcome>(
  props: PaneScreenProps<Context, Outcome>,
) {
  const { view, navigation, ...controls } = props.controls;
  if (view.kind === 'history') {
    return (
      <HistoryView
        onSelect={navigation.openThread}
        onBack={navigation.backToStart}
        onSignOut={controls.signOut}
        onThreadDeleted={controls.onThreadDeleted}
      />
    );
  }
  if (view.kind === 'thread') {
    return <ThreadScreen {...props} threadId={view.threadId} />;
  }
  return (
    <NewChatView
      testIdPrefix={props.testIdPrefix}
      revision={view.revision}
      greeting={props.greeting}
      starterPrompts={props.starterPrompts}
      messageContext={props.messageContext}
      onThreadCreated={controls.onThreadCreated}
      onHistory={navigation.showHistory}
    />
  );
}

function ThreadScreen<Context, Outcome>({
  pane,
  controls,
  threadId,
  ...props
}: PaneScreenProps<Context, Outcome> & { readonly threadId: string }) {
  const { navigation } = controls;
  return (
    <ConversationView
      testIdPrefix={props.testIdPrefix}
      threadId={threadId}
      tools={props.tools}
      ThreadTools={props.ThreadTools}
      messageContext={props.messageContext}
      events={{
        onRunSettled: pane.refreshThread,
        onUnauthorized: controls.signOut,
        onError: controls.onError,
      }}
      header={{
        sessionKey: props.sessionKey,
        layout: 'narrow',
        newChat: { start: navigation.newChat },
        events: {
          onNewChat: navigation.newChat,
          onThreadDeleted: controls.onThreadDeleted,
        },
      }}
    />
  );
}
