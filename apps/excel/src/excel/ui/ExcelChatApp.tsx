import { useCallback, useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import {
  QueryClient,
  QueryClientProvider,
  useQueryClient,
} from "@tanstack/react-query";
import {
  activeRunsControllerCancel,
  getThreadsControllerFindOneQueryKey,
} from "@ayunis/api-client/endpoints";
import { SurfaceScope, type MeResponseDto } from "@ayunis/api-client/schemas";
import { createMemoryChatDraftStorage } from "@ayunis/chat/composer";
import {
  createAuthenticatedRunEndpoints,
  createChatRunLifecycle,
} from "@ayunis/chat/runs";
import {
  Conversation,
  History,
  NewChat,
  stopChatStart,
  type ChatConfig,
  type ChatStarted,
} from "@ayunis/chat/surface";
import { createOfficeMicrophoneAcquirer } from "@ayunis/office-addin/microphone";
import type { OfficeAddinSession } from "@ayunis/office-addin/session";
import { Button } from "@ayunis/ui/components/button";
import { Toaster } from "@ayunis/ui/components/sonner";
import { usePaneNavigation } from "@/excel/lib/use-pane-navigation";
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
}

const acquireOfficeMicrophone = createOfficeMicrophoneAcquirer();
const newChatDraftKey = (revision: number) => `excel:new:${revision}`;

export function ExcelChatApp(props: PaneProps) {
  const [queryClient] = useState(
    () =>
      new QueryClient({
        defaultOptions: {
          queries: { retry: false, refetchOnWindowFocus: false },
        },
      }),
  );
  return (
    <QueryClientProvider client={queryClient}>
      <Toaster />
      {props.user.scopes.includes(SurfaceScope.chat) ? (
        <ExcelPane {...props} />
      ) : (
        <ChatUnavailable session={props.session} />
      )}
    </QueryClientProvider>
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

function usePaneRuntime({ user, session }: PaneProps) {
  const [transport] = useState(() =>
    createAuthenticatedRunEndpoints(
      session.transport.fetch,
      activeRunsControllerCancel,
    ),
  );
  const [lifecycle] = useState(() => createChatRunLifecycle(transport));
  const [drafts] = useState(createMemoryChatDraftStorage);
  const [workbook] = useState(createExcelWorkbookAdapter);
  const [snapshots] = useState(createWorkbookSourceSnapshotRegistry);
  const [clientTools] = useState(() =>
    createExcelClientTools(workbook, snapshots),
  );
  const [toolCards] = useState(() => createExcelToolCards(workbook, snapshots));
  const queryClient = useQueryClient();
  const { view, navigation } = usePaneNavigation();
  useEffect(
    () =>
      session.onEnd(() => {
        lifecycle.reset();
        snapshots.clear();
        queryClient.clear();
      }),
    [session, lifecycle, queryClient, snapshots],
  );
  return {
    user,
    transport,
    lifecycle,
    drafts,
    clientTools,
    toolCards,
    view,
    navigation,
    queryClient,
  };
}

type PaneRuntime = ReturnType<typeof usePaneRuntime>;
type ExcelChatConfig = ChatConfig<ExcelReadRangeDependencies, string>;

function useChatConfig(
  runtime: PaneRuntime,
  session: OfficeAddinSession,
  onError: () => void,
  startNewChat: () => void,
): ExcelChatConfig {
  const { t } = useTranslation("common");
  const { user, view, navigation, queryClient } = runtime;
  const preparedRevision = view.kind === "new" ? view.revision : undefined;
  const openStarted = useCallback(
    ({ thread }: ChatStarted) => {
      queryClient.setQueryData(
        getThreadsControllerFindOneQueryKey(thread.id),
        thread,
      );
      if (preparedRevision !== undefined) {
        navigation.openPreparedThread(preparedRevision, thread.id);
      }
    },
    [navigation, preparedRevision, queryClient],
  );
  return {
    sessionKey: `${user.orgId}:${user.id}:${session.generation}`,
    transport: runtime.transport,
    layout: "narrow",
    drafts: runtime.drafts,
    acquireMicrophone: (signal) =>
      acquireOfficeMicrophone(signal, {
        message: t("chatInput.microphoneReloadHint"),
        label: t("chatInput.microphoneReload"),
      }),
    toolCards: runtime.toolCards,
    clientTools: runtime.clientTools,
    newChat: { start: startNewChat },
    events: {
      onNewChat: startNewChat,
      onThreadStarted: openStarted,
      onThreadDeleted: navigation.showHistory,
      onUnauthorized: () => void session.signOut().catch(onError),
      onError,
    },
  };
}

function ExcelPane(props: PaneProps) {
  const runtime = usePaneRuntime(props);
  const [failed, setFailed] = useState(false);
  const onError = useCallback(() => setFailed(true), []);
  const { view, navigation, lifecycle } = runtime;
  const stopCurrentStart = useCallback(() => {
    if (view.kind === "new") {
      stopChatStart(lifecycle, newChatDraftKey(view.revision));
    }
  }, [lifecycle, view]);
  const startNewChat = useCallback(() => {
    stopCurrentStart();
    navigation.newChat();
  }, [navigation, stopCurrentStart]);
  const showHistory = useCallback(() => {
    stopCurrentStart();
    navigation.showHistory();
  }, [navigation, stopCurrentStart]);
  const config = useChatConfig(runtime, props.session, onError, startNewChat);
  return (
    <ExcelPaneFrame
      view={view}
      error={failed}
      onDismissError={() => setFailed(false)}
      onBackToStart={startNewChat}
      onHistory={showHistory}
      onSignOut={() => void props.session.signOut().catch(onError)}
    >
      <PaneScreen runtime={runtime} config={config} />
    </ExcelPaneFrame>
  );
}

function PaneScreen({
  runtime,
  config,
}: Readonly<{ runtime: PaneRuntime; config: ExcelChatConfig }>) {
  const greeting = useWorkbookGreeting();
  const { view, lifecycle, navigation } = runtime;
  if (view.kind === "history") {
    return (
      <div className="absolute inset-0 overflow-y-auto p-2">
        <History
          config={config}
          lifecycle={lifecycle}
          onSelect={navigation.openThread}
        />
      </div>
    );
  }
  if (view.kind === "thread") {
    return (
      <div className="absolute inset-0" data-testid="excel-conversation">
        <Conversation
          threadId={view.threadId}
          config={config}
          lifecycle={lifecycle}
        />
      </div>
    );
  }
  return (
    <ExcelNewChat
      revision={view.revision}
      lifecycle={lifecycle}
      config={config}
      greeting={greeting}
    />
  );
}

function ExcelNewChat({
  revision,
  lifecycle,
  config,
  greeting,
}: Readonly<{
  revision: number;
  lifecycle: PaneRuntime["lifecycle"];
  config: ExcelChatConfig;
  greeting: string;
}>) {
  const { t } = useTranslation("excel");
  const starterPrompts = ["summarize", "categorize", "createTable"].map(
    (key) => ({
      label: t(`newChat.starters.${key}`),
      prompt: t(`newChat.starters.${key}`),
    }),
  );
  return (
    <div
      className="absolute inset-0 isolate flex flex-col overflow-hidden"
      data-testid="excel-new-chat"
    >
      <NewChat
        key={revision}
        config={config}
        content={{
          greeting: { title: greeting },
          starterPrompts,
        }}
        lifecycle={lifecycle}
        draftKey={newChatDraftKey(revision)}
      />
    </div>
  );
}
