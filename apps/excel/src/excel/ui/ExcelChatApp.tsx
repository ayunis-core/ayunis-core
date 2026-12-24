import { useState } from "react";
import { useTranslation } from "react-i18next";
import { SurfaceScope, type MeResponseDto } from "@ayunis/api-client/schemas";
import { ChatRuntimeProvider } from "@ayunis/chat/engine";
import { CompactChat, type CompactChatFrameProps } from "@ayunis/chat/surface";
import { Notices } from "@ayunis/chat/ui";
import { createUserChatClient } from "@ayunis/chat/user-client";
import { createOfficeMicrophoneAcquirer } from "@ayunis/office-addin/microphone";
import type { OfficeAddinSession } from "@ayunis/office-addin/session";
import { Button } from "@ayunis/ui/components/button";
import { Toaster } from "@ayunis/ui/components/sonner";
import { useWorkbookGreeting } from "@/excel/lib/use-workbook-greeting";
import { createExcelWorkbookAdapter } from "@/excel/host/workbook-adapter";
import {
  createExcelClientTools,
  createExcelToolCards,
} from "@/excel/model/chat-extensions";
import { ExcelPaneFrame } from "@/excel/ui/ExcelPaneFrame";
import type { ExcelReadRangeDependencies } from "@/features/read-range/lib/read-range";
import { createWorkbookSourceSnapshotRegistry } from "@/shared/model/workbook-source-snapshot";

interface PaneProps {
  readonly user: MeResponseDto;
  readonly session: OfficeAddinSession;
  readonly sessionKey: string;
}

const acquireOfficeMicrophone = createOfficeMicrophoneAcquirer();
const chatClient = createUserChatClient();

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

function ChatUnavailable({ session }: Pick<PaneProps, "session">) {
  const { t } = useTranslation("excel");
  return (
    <div className="space-y-3 p-4">
      <p role="alert">{t("frame.chatUnavailable")}</p>
      <Button onClick={() => void session.signOut().catch(() => undefined)}>
        {t("frame.signOut")}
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

function WorkbookChat({ session, sessionKey }: Omit<PaneProps, "user">) {
  const [workbook] = useState(createWorkbookChat);
  const title = useWorkbookGreeting();
  const { t } = useTranslation("excel");
  const { t: tCommon } = useTranslation("common");
  const starterPrompts = ["summarize", "categorize", "createTable"].map(
    (key) => ({
      label: t(`newChat.starters.${key}`),
      prompt: t(`newChat.starters.${key}`),
    }),
  );
  return (
    <ChatRuntimeProvider key={sessionKey} client={chatClient}>
      <Notices.Outlet />
      <CompactChat<ExcelReadRangeDependencies, string>
        session={{
          key: sessionKey,
          onEnd: session.onEnd,
          signOut: session.signOut,
        }}
        content={{ greeting: { title }, starterPrompts }}
        acquireMicrophone={(signal) =>
          acquireOfficeMicrophone(signal, {
            message: tCommon("chatInput.microphoneReloadHint"),
            label: tCommon("chatInput.microphoneReload"),
          })
        }
        onSessionEnd={workbook.clear}
        frame={(props) => (
          <WorkbookChatFrame {...props} integrations={workbook} />
        )}
      />
    </ChatRuntimeProvider>
  );
}

type WorkbookChatFrameProps = CompactChatFrameProps<
  ExcelReadRangeDependencies,
  string
> & {
  readonly integrations: Pick<
    ReturnType<typeof createWorkbookChat>,
    "clientTools" | "toolCards"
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
    <ExcelPaneFrame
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
    </ExcelPaneFrame>
  );
}

function ExcelScreenFrame({
  view,
  children,
}: Readonly<{
  view: "new" | "history" | "thread";
  children: React.ReactNode;
}>) {
  if (view === "history") {
    return (
      <div className="absolute inset-0 overflow-y-auto p-2">{children}</div>
    );
  }
  if (view === "thread") {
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
