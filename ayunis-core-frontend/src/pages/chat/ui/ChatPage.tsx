import { useCallback, useRef, useState, type RefObject } from 'react';
import {
  ThreadProvider,
  type ChatThreadState,
  type ThreadRunEvents,
} from '@ayunis/chat/engine';
import type { ThreadRootProps } from '@ayunis/chat/ui';
import { useThreadsControllerFindOne } from '@ayunis/api-client/endpoints';
import { useTranslation } from 'react-i18next';
import { useWebChatEvents } from '@/widgets/chat-input';
import { CreateChatWorkspaceDialog } from '@/widgets/chat-workspace-menu';
import ChatInterfaceLayout from '@/layouts/chat-interface-layout/ui/ChatInterfaceLayout';
import type { Thread } from '@/pages/chat/model/openapi';
import { showError } from '@/shared/lib/toast';
import { PiiMaskProvider } from '@/widgets/markdown';
import type { ArtifactPanelHandle } from '@/shared/model/artifact-panel';
import { useRunErrorHandler } from '@/pages/chat/hooks/useRunErrorHandler';
import { useLetterheadChange } from '@/pages/chat/hooks/useLetterheadChange';
import AppLayout from '@/layouts/app-layout';
import { useArtifactActions } from '@/pages/chat/hooks/useArtifactActions';
import { ChatSidePanel } from './ChatSidePanel';
import { useChatSidePanelTransitions } from '@/pages/chat/hooks/useChatSidePanelTransitions';
import { useChatSidePanelState } from '@/pages/chat/hooks/useChatSidePanelState';
import { useContextHintSummary } from '@/pages/chat/hooks/useContextHintSummary';
import {
  ProductiveOutcomeProvider,
  useTrackProductiveOutcome,
} from '@/shared/lib/openpanel-outcomes';
import { useWebRunObserver } from '@/pages/chat/api/useWebRunObserver';
import { chatToolCards } from '@/pages/chat/ui/agent-run-timeline/lib/tool-card-registrations';
import { useCheckArtifactTool } from '@/pages/chat/hooks/useCheckArtifactTool';
import { useJsxFixAction } from '@/pages/chat/hooks/useJsxFixAction';
import { ChatConversation } from './ChatConversation';

interface ChatPageProps {
  readonly sessionKey: string;
  readonly thread: Thread;
  readonly initialArtifactId?: string;
}

export default function ChatPage({
  sessionKey,
  thread: initialThread,
  initialArtifactId,
}: ChatPageProps) {
  const { data: thread = initialThread } = useThreadsControllerFindOne(
    initialThread.id,
  );
  const artifactPanelRef = useRef<ArtifactPanelHandle>(null);
  const [threadMasks, setThreadMasks] =
    useState<Pick<ChatThreadState, 'id' | 'piiMasks'>>();
  const handleThreadState = useCallback(
    ({ id, piiMasks }: ChatThreadState) =>
      setThreadMasks((previous) =>
        previous?.id === id && previous.piiMasks === piiMasks
          ? previous
          : { id, piiMasks },
      ),
    [],
  );
  const [workspaceFor, setWorkspaceFor] = useState<string>();
  const sidePanel = useChatSidePanel(
    thread,
    initialArtifactId,
    artifactPanelRef,
  );
  const clientTools = useCheckArtifactTool(thread);
  const runEvents = useWebThreadRunEvents(handleThreadState);
  const masks =
    threadMasks?.id === thread.id ? threadMasks.piiMasks : thread.piiMasks;

  return (
    <AppLayout>
      <ProductiveOutcomeProvider threadId={thread.id}>
        <ChatInterfaceLayout
          sidePanel={
            sidePanel.panel && (
              <PiiMaskProvider masks={masks}>{sidePanel.panel}</PiiMaskProvider>
            )
          }
        >
          <ThreadProvider
            key={sessionKey}
            threadId={thread.id}
            clientTools={clientTools}
            events={runEvents}
          >
            <TrackedConversation
              thread={thread}
              clientTools={clientTools.registry}
              sidePanel={sidePanel}
              onCreateWorkspace={setWorkspaceFor}
            />
          </ThreadProvider>
        </ChatInterfaceLayout>
      </ProductiveOutcomeProvider>
      <CreateChatWorkspaceDialog
        threadId={workspaceFor ?? thread.id}
        open={workspaceFor !== undefined}
        onOpenChange={(open) => {
          if (!open) setWorkspaceFor(undefined);
        }}
      />
    </AppLayout>
  );
}

function useWebThreadRunEvents(
  onThreadState: (thread: ChatThreadState) => void,
): ThreadRunEvents {
  const { t } = useTranslation('chat');
  return {
    observeRun: useWebRunObserver(),
    onRunError: useRunErrorHandler(),
    onError: (error) => {
      console.error('Error in shared chat conversation:', error);
      showError(t('chat.errorSendMessage'));
    },
    onThreadState,
  };
}

function useChatSidePanel(
  thread: Thread,
  initialArtifactId: string | undefined,
  artifactPanelRef: RefObject<ArtifactPanelHandle | null>,
) {
  const state = useChatSidePanelState(thread.id, initialArtifactId);
  const actions = useArtifactActions(
    thread.id,
    initialArtifactId,
    thread.workspaceId,
  );
  const jsxFix = useJsxFixAction(thread.id);
  const { handleLetterheadChange } = useLetterheadChange({
    artifactId: actions.artifactPanel.artifact?.id ?? '',
    threadId: thread.id,
    workspaceId: thread.workspaceId,
  });
  const transitions = useChatSidePanelTransitions({
    artifactPanelRef,
    isArtifactDetailOpen: state.view === 'artifact-detail',
    openArtifact: state.openArtifact,
    toggleArtifactPanel: state.toggle,
    changeTab: state.openTab,
  });
  const panel = state.isOpen ? (
    <ChatSidePanel
      threadId={thread.id}
      view={state.view}
      artifactPanelRef={artifactPanelRef}
      artifactPanelProps={{
        ...actions.artifactPanel,
        onBack: () => state.openTab('artifacts'),
        onClose: state.close,
        onSave: actions.handleSaveArtifact,
        onRevert: actions.handleRevertArtifact,
        onExport: actions.handleExportArtifact,
        onLetterheadChange: handleLetterheadChange,
        isExporting: actions.isExporting,
        jsxFix,
      }}
      onSelectArtifact={transitions.openArtifactPanel}
      onTabChange={transitions.changeTab}
      onClose={transitions.toggleArtifactPanel}
    />
  ) : undefined;
  return { isOpen: state.isOpen, transitions, panel };
}

interface TrackedConversationProps {
  readonly thread: Thread;
  readonly clientTools: ThreadRootProps['clientTools'];
  readonly sidePanel: ReturnType<typeof useChatSidePanel>;
  readonly onCreateWorkspace: (threadId: string) => void;
}

/** Rendered inside `ProductiveOutcomeProvider`, which the outcome tracking reads. */
function TrackedConversation({
  thread,
  clientTools,
  sidePanel: { isOpen, transitions },
  onCreateWorkspace,
}: TrackedConversationProps) {
  const contextSummary = useContextHintSummary(thread.id, thread.workspaceId);
  const trackOutcome = useTrackProductiveOutcome();
  const { onNavigate, hrefFor } = useWebChatEvents();
  const handleMessageCopied = useCallback(
    (role: 'user' | 'assistant') => {
      if (role === 'assistant') {
        trackOutcome({
          outcome_type: 'answer_copied',
          output_type: 'answer',
        });
      }
    },
    [trackOutcome],
  );
  const handleCodeCopied = useCallback(
    () => trackOutcome({ outcome_type: 'code_copied', output_type: 'code' }),
    [trackOutcome],
  );
  const handleChartDownloaded = useCallback(
    () =>
      trackOutcome({
        outcome_type: 'visual_downloaded',
        output_type: 'chart',
        format: 'png',
      }),
    [trackOutcome],
  );
  return (
    <ChatConversation
      root={{
        toolCards: chatToolCards,
        clientTools,
        events: {
          onOpenArtifact: transitions.openArtifactPanel,
          onMessageCopied: handleMessageCopied,
          onCodeCopied: handleCodeCopied,
          onChartDownloaded: handleChartDownloaded,
          onNavigate,
          hrefFor,
        },
      }}
      artifactPanel={{ open: isOpen, toggle: transitions.toggleArtifactPanel }}
      contextHint={{
        summary: contextSummary,
        open: () => transitions.changeTab('context'),
      }}
      onCreateWorkspace={onCreateWorkspace}
    />
  );
}
