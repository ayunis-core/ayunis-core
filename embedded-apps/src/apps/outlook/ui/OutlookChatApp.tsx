import { useEffect, useLayoutEffect, useRef } from 'react';
import { SurfaceScope, type MeResponseDto } from '@/shared/api/schemas';
import { CompactChat } from '@/bootstrap/compact-chat';
import { createOfficeMicrophoneAcquirer } from '@/shared/office/microphone';
import type { OfficeAddinSession } from '@/shared/office/session';
import { Button } from '@ayunis/ui/components/button';
import { Toaster } from '@ayunis/ui/components/sonner';
import { useTranslation } from 'react-i18next';
import { startPaneItemChats } from '@/features/outlook-mail/lib/pane-item-chats';
import {
  canOpenStartedChat,
  newChatDraftKey,
} from '@/features/outlook-mail/lib/new-chat-item';
import { useEmailGreeting } from '@/features/outlook-mail/lib/use-email-greeting';
import {
  PaneConversation,
  type OutlookChatFrameProps,
} from '@/apps/outlook/ui/PaneConversation';
import { DefaultLayout } from '@/layouts/default-layout';

type PaneProps = Readonly<{
  user: MeResponseDto;
  session: OfficeAddinSession;
  sessionKey: string;
}>;

const acquireOfficeMicrophone = createOfficeMicrophoneAcquirer();

// The web app stores light, dark or system under the same key.
function storedPaneTheme(): 'light' | 'dark' {
  try {
    const stored = window.localStorage.getItem('ayunis-theme');
    if (stored === 'system') {
      return window.matchMedia('(prefers-color-scheme: dark)').matches
        ? 'dark'
        : 'light';
    }
    return stored === 'dark' ? 'dark' : 'light';
  } catch {
    return 'light';
  }
}

export function OutlookChatApp(props: PaneProps) {
  useLayoutEffect(() => {
    const theme = storedPaneTheme();
    document.documentElement.classList.toggle('dark', theme === 'dark');
    document.documentElement.classList.toggle('light', theme === 'light');
  }, []);

  return (
    <>
      <Toaster theme={storedPaneTheme()} />
      {props.user.scopes.includes(SurfaceScope.chat) ? (
        <MailChat {...props} />
      ) : (
        <ChatUnavailable session={props.session} />
      )}
    </>
  );
}

function ChatUnavailable({ session }: Pick<PaneProps, 'session'>) {
  const { t } = useTranslation('outlook');
  return (
    <div className="space-y-2 p-4">
      <p role="alert">{t('chat.unavailable')}</p>
      <Button
        type="button"
        variant="outline"
        onClick={() => void session.signOut().catch(() => undefined)}
      >
        {t('pane.signOut')}
      </Button>
    </div>
  );
}

function MailChat({ user, session, sessionKey }: PaneProps) {
  const { t } = useTranslation('chat');
  const { t: tCommon } = useTranslation('common');
  const title = useEmailGreeting();
  const starterPrompts = [
    t('newChat.embedded.prepareReply'),
    t('newChat.embedded.summarizeEmail'),
  ].map((prompt) => ({ label: prompt, prompt }));
  return (
    <CompactChat
      session={{
        key: sessionKey,
        fetch: session.transport.fetch,
        onEnd: session.onEnd,
        signOut: session.signOut,
      }}
      content={{ greeting: { title }, starterPrompts }}
      acquireMicrophone={(signal) =>
        acquireOfficeMicrophone(signal, {
          message: tCommon('chatInput.microphoneReloadHint'),
          label: tCommon('chatInput.microphoneReload'),
        })
      }
      initialDraftKey={newChatDraftKey(null)}
      draftKeyForNewChat={newChatDraftKey}
      resumeDraftFromHistory
      frame={(bindings: OutlookChatFrameProps) => (
        <OutlookPane {...bindings} session={session} userId={user.id} />
      )}
    />
  );
}

type OutlookPaneProps = OutlookChatFrameProps & {
  readonly session: OfficeAddinSession;
  readonly userId: string;
};

function useItemChats({
  navigation,
  threadExists,
  userId,
  session,
}: OutlookPaneProps) {
  const connection = useRef<ReturnType<typeof startPaneItemChats>>(undefined);
  useEffect(() => {
    const chats = startPaneItemChats(
      {
        ...navigation,
        startNewChat: (itemKey) =>
          navigation.startNewChat(newChatDraftKey(itemKey)),
      },
      threadExists,
      userId,
    );
    connection.current = chats;
    const unsubscribe = session.onEnd(chats.stop);
    return () => {
      unsubscribe();
      chats.stop();
      connection.current = undefined;
    };
  }, [navigation, session, threadExists, userId]);
  return () => connection.current?.onThreadCreating() ?? (() => undefined);
}

function OutlookPane(props: OutlookPaneProps) {
  const onThreadCreating = useItemChats(props);
  return (
    <DefaultLayout
      namespace="outlook"
      view={props.view}
      error={props.error}
      onDismissError={props.dismissError}
      onBackToStart={props.backToStart}
      onHistory={props.showHistory}
      onSignOut={props.signOut}
    >
      <OutlookScreen {...props} onThreadCreating={onThreadCreating} />
    </DefaultLayout>
  );
}

function OutlookScreen({
  view,
  renderScreen,
  onThreadCreating,
}: OutlookChatFrameProps &
  Readonly<{ onThreadCreating: ReturnType<typeof useItemChats> }>) {
  if (view.kind === 'history')
    return (
      <div className="absolute inset-0 overflow-y-auto p-2">
        {renderScreen()}
      </div>
    );
  if (view.kind === 'thread')
    return (
      <div className="absolute inset-0" data-testid="outlook-conversation">
        <PaneConversation
          threadId={view.threadId}
          renderScreen={renderScreen}
        />
      </div>
    );
  return (
    <main
      className="absolute inset-0 isolate flex flex-col overflow-hidden"
      data-testid="outlook-new-chat"
    >
      {renderScreen({ events: { onThreadCreating }, canOpenStartedChat })}
    </main>
  );
}
