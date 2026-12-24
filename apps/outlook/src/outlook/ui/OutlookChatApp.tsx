import { useEffect, useLayoutEffect } from 'react';
import { SurfaceScope, type MeResponseDto } from '@ayunis/api-client/schemas';
import { ChatRuntimeProvider } from '@ayunis/chat/engine';
import { CompactChat } from '@ayunis/chat/surface';
import { Notices } from '@ayunis/chat/ui';
import { createUserChatClient } from '@ayunis/chat/user-client';
import { createOfficeMicrophoneAcquirer } from '@ayunis/office-addin/microphone';
import type { OfficeAddinSession } from '@ayunis/office-addin/session';
import { Button } from '@ayunis/ui/components/button';
import { Toaster } from '@ayunis/ui/components/sonner';
import { History } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { currentOutlookItemKey } from '@/features/outlook-tools';
import { useEmailGreeting } from '@/outlook/lib/use-email-greeting';
import { watchOutlookItem } from '@/outlook/lib/watch-outlook-item';
import { PaneChatHistory } from '@/outlook/ui/PaneChatHistory';
import {
  PaneConversation,
  type OutlookChatFrameProps,
} from '@/outlook/ui/PaneConversation';
import { PaneHeading } from '@/outlook/ui/PaneHeading';

type PaneProps = Readonly<{
  user: MeResponseDto;
  session: OfficeAddinSession;
  sessionKey: string;
}>;

const acquireOfficeMicrophone = createOfficeMicrophoneAcquirer();
const chatClient = createUserChatClient();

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

function MailChat({ session, sessionKey }: PaneProps) {
  const { t } = useTranslation('chat');
  const { t: tCommon } = useTranslation('common');
  const title = useEmailGreeting();
  useEffect(() => watchOutlookItem(), []);
  const starterPrompts = [
    t('newChat.embedded.prepareReply'),
    t('newChat.embedded.summarizeEmail'),
  ].map((prompt) => ({ label: prompt, prompt }));
  return (
    <ChatRuntimeProvider key={sessionKey} client={chatClient}>
      <Notices.Outlet />
      <CompactChat
        session={{
          key: sessionKey,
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
        // The mail tools act only on the email a message was sent from,
        // even if the user moves on while its chat is being created.
        messageContext={currentOutlookItemKey}
        resumeDraftFromHistory
        frame={(bindings: OutlookChatFrameProps) => (
          <OutlookPane {...bindings} />
        )}
      />
    </ChatRuntimeProvider>
  );
}

function PaneRequestFailed({ onDismiss }: Readonly<{ onDismiss: () => void }>) {
  const { t } = useTranslation('outlook');
  return (
    <div className="z-20 flex items-center justify-between gap-2 px-3 py-1">
      <p role="alert" className="text-sm text-destructive">
        {t('chat.requestFailed')}
      </p>
      <Button type="button" variant="ghost" size="sm" onClick={onDismiss}>
        {t('chat.dismiss')}
      </Button>
    </div>
  );
}

function NewChatHeading({ onHistory }: Readonly<{ onHistory: () => void }>) {
  const { t } = useTranslation('chat');
  return (
    <PaneHeading
      title={t('newChat.newChat')}
      actions={
        <Button
          type="button"
          variant="ghost"
          size="icon"
          aria-label={t('chat.chats')}
          data-testid="embedded-history"
          onClick={onHistory}
        >
          <History className="h-5 w-5" />
        </Button>
      }
    />
  );
}

function OutlookPane(props: OutlookChatFrameProps) {
  return (
    <div className="outlook-pane flex h-full min-h-0 flex-col bg-background">
      {props.error && <PaneRequestFailed onDismiss={props.dismissError} />}
      <div className="relative flex min-h-0 flex-1 flex-col">
        <OutlookScreen {...props} />
      </div>
    </div>
  );
}

function OutlookScreen({
  view,
  renderScreen,
  backToStart,
  signOut,
  showHistory,
  historyEmpty,
}: OutlookChatFrameProps) {
  if (view.kind === 'history') {
    return (
      <PaneChatHistory
        empty={historyEmpty}
        onBack={backToStart}
        onSignOut={signOut}
      >
        {renderScreen()}
      </PaneChatHistory>
    );
  }
  if (view.kind === 'thread') {
    return (
      <div className="min-h-0 flex-1" data-testid="outlook-conversation">
        <PaneConversation
          threadId={view.threadId}
          renderScreen={renderScreen}
        />
      </div>
    );
  }
  return (
    <main
      className="absolute inset-0 isolate flex flex-col overflow-hidden"
      data-testid="outlook-new-chat"
    >
      <div className="sticky top-0 z-10 mb-1.5 w-full shrink-0 bg-background px-3 pt-2">
        <NewChatHeading onHistory={showHistory} />
      </div>
      {renderScreen()}
    </main>
  );
}
