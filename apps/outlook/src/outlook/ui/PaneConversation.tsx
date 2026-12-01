import { useState } from 'react';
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
}: Readonly<{
  threadId: string;
  renderScreen: OutlookChatFrameProps['renderScreen'];
}>) {
  const [threadState, setThreadState] = useState<ChatThreadState>();
  const current = threadState?.id === threadId ? threadState : NO_STATE;
  const { bridge, dispatch } = useStandaloneOutlookTools({
    threadId,
    messages: current.messages,
    piiMasks: current.piiMasks,
  });

  return (
    <OutlookToolBridgeContext.Provider value={bridge}>
      {renderScreen({
        clientTools: dispatch,
        events: { onThreadState: setThreadState },
      })}
    </OutlookToolBridgeContext.Provider>
  );
}
