import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { SurfaceScope, type MeResponseDto } from '@/shared/api/schemas';
import {
  CompactChat,
  type CompactChatFrameProps,
} from '@/bootstrap/compact-chat';
import { createOfficeMicrophoneAcquirer } from '@/shared/office/microphone';
import type { OfficeAddinSession } from '@/shared/office/session';
import { Button } from '@ayunis/ui/components/button';
import { Toaster } from '@ayunis/ui/components/sonner';
import { useWorkbookGreeting } from '@/features/excel-workbook/lib/use-workbook-greeting';
import { createExcelWorkbookAdapter } from '@/features/excel-workbook/host/workbook-adapter';
import {
  createExcelClientTools,
  createExcelToolCards,
} from '@/features/excel-workbook/model/chat-extensions';
import { DefaultLayout } from '@/layouts/default-layout';
import type { ExcelReadRangeDependencies } from '@/features/excel-workbook/tools/read-range/lib/read-range';
import { createWorkbookSourceSnapshotRegistry } from '@/features/excel-workbook/shared/model/workbook-source-snapshot';

interface PaneProps {
  readonly user: MeResponseDto;
  readonly session: OfficeAddinSession;
  readonly sessionKey: string;
}

const acquireOfficeMicrophone = createOfficeMicrophoneAcquirer();

export function ExcelChatApp(props: PaneProps) {
  return (
    <>
      <Toaster />
      {props.user.scopes.includes(SurfaceScope.chat) ? (
        <WorkbookChat {...props} />
      ) : (
        <ChatUnavailable session={props.session} />
      )}
    </>
  );
}

function ChatUnavailable({ session }: Pick<PaneProps, 'session'>) {
  const { t } = useTranslation('excel');
  return (
    <div className="space-y-3 p-4">
      <p role="alert">{t('frame.chatUnavailable')}</p>
      <Button onClick={() => void session.signOut().catch(() => undefined)}>
        {t('frame.signOut')}
      </Button>
    </div>
  );
}

function createWorkbookChat() {
  const workbook = createExcelWorkbookAdapter();
  const snapshots = createWorkbookSourceSnapshotRegistry();
  return {
    clientTools: createExcelClientTools(workbook, snapshots),
    toolCards: createExcelToolCards(workbook, snapshots),
    clear: () => snapshots.clear(),
  };
}

function WorkbookChat({ session, sessionKey }: Omit<PaneProps, 'user'>) {
  const [workbook] = useState(createWorkbookChat);
  const title = useWorkbookGreeting();
  const { t } = useTranslation('excel');
  const { t: tCommon } = useTranslation('common');
  const starterPrompts = ['summarize', 'categorize', 'createTable'].map(
    (key) => ({
      label: t(`newChat.starters.${key}`),
      prompt: t(`newChat.starters.${key}`),
    }),
  );
  return (
    <CompactChat<ExcelReadRangeDependencies, string>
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
      onSessionEnd={workbook.clear}
      frame={(props) => (
        <WorkbookChatFrame {...props} integrations={workbook} />
      )}
    />
  );
}

type WorkbookChatFrameProps = CompactChatFrameProps<
  ExcelReadRangeDependencies,
  string
> & {
  readonly integrations: Pick<
    ReturnType<typeof createWorkbookChat>,
    'clientTools' | 'toolCards'
  >;
};

function WorkbookChatFrame({
  view,
  error,
  dismissError,
  newChat,
  showHistory,
  signOut,
  renderScreen,
  integrations,
}: WorkbookChatFrameProps) {
  return (
    <DefaultLayout
      namespace="excel"
      view={view}
      error={error}
      onDismissError={dismissError}
      onBackToStart={newChat}
      onHistory={showHistory}
      onSignOut={signOut}
    >
      <ExcelScreenFrame view={view.kind}>
        {renderScreen(integrations)}
      </ExcelScreenFrame>
    </DefaultLayout>
  );
}

function ExcelScreenFrame({
  view,
  children,
}: Readonly<{
  view: 'new' | 'history' | 'thread';
  children: React.ReactNode;
}>) {
  if (view === 'history') {
    return (
      <div className="absolute inset-0 overflow-y-auto p-2">{children}</div>
    );
  }
  if (view === 'thread') {
    return (
      <div className="absolute inset-0" data-testid="excel-conversation">
        {children}
      </div>
    );
  }
  return (
    <div
      className="absolute inset-0 isolate flex flex-col overflow-hidden"
      data-testid="excel-new-chat"
    >
      {children}
    </div>
  );
}
