import { useCallback, useMemo, useState } from 'react';
import type { OutlookDraftOutcome } from '@ayunis/analytics/openpanel';
import type {
  ChatThreadState,
  CompactChatFrameProps,
} from '@ayunis/chat/surface';
import type {
  OutlookToolDependencies,
  OutlookToolOutcome,
} from '@/features/outlook-tools';
import { OutlookToolBridgeContext } from '@/outlook/model/outlook-tool-bridge';
import { useStandaloneOutlookTools } from '@/outlook/lib/use-standalone-outlook-tools';
import {
  observeRunFunnel,
  trackDraftOutcome,
  type LoadedThread,
} from '@/outlook/lib/openpanel';

export type OutlookChatFrameProps = CompactChatFrameProps<
  OutlookToolDependencies,
  OutlookToolOutcome
>;

const NO_STATE: Pick<ChatThreadState, 'messages' | 'piiMasks'> = {
  messages: [],
  piiMasks: [],
};

export function PaneConversation({
  threadId,
  renderScreen,
  loadedThread,
}: Readonly<{
  threadId: string;
  renderScreen: OutlookChatFrameProps['renderScreen'];
  loadedThread: LoadedThread;
}>) {
  const [threadState, setThreadState] = useState<ChatThreadState>();
  const current = threadState?.id === threadId ? threadState : NO_STATE;
  const onDraftUsed = useCallback(
    (outcome: OutlookDraftOutcome) =>
      trackDraftOutcome(loadedThread(threadId), outcome),
    [loadedThread, threadId],
  );
  const observeRun = useMemo(
    () => observeRunFunnel(loadedThread),
    [loadedThread],
  );
  const { bridge, dispatch } = useStandaloneOutlookTools({
    threadId,
    messages: current.messages,
    piiMasks: current.piiMasks,
    onDraftUsed,
  });

  return (
    <OutlookToolBridgeContext.Provider value={bridge}>
      {renderScreen({
        clientTools: dispatch,
        events: { onThreadState: setThreadState, observeRun },
      })}
    </OutlookToolBridgeContext.Provider>
  );
}
