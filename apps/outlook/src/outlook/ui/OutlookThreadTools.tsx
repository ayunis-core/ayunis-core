import { useState } from 'react';
import type { ChatThreadState } from '@ayunis/chat/engine';
import type { OfficeThreadToolsProps } from '@ayunis/office-addin/chat-pane';
import type {
  OutlookToolDependencies,
  OutlookToolOutcome,
} from '@/features/outlook-tools';
import { OutlookToolBridgeContext } from '@/outlook/model/outlook-tool-bridge';
import { useStandaloneOutlookTools } from '@/outlook/lib/use-standalone-outlook-tools';

const NO_STATE: Pick<ChatThreadState, 'messages' | 'piiMasks'> = {
  messages: [],
  piiMasks: [],
};

/** The mail tools of the open chat, which follow its messages. */
export function OutlookThreadTools({
  threadId,
  children,
}: OfficeThreadToolsProps<OutlookToolDependencies, OutlookToolOutcome>) {
  const [threadState, setThreadState] = useState<ChatThreadState>();
  const current = threadState?.id === threadId ? threadState : NO_STATE;
  const { bridge, dispatch } = useStandaloneOutlookTools({
    threadId,
    messages: current.messages,
    piiMasks: current.piiMasks,
  });

  return (
    <OutlookToolBridgeContext.Provider value={bridge}>
      {children({ clientTools: dispatch, onThreadState: setThreadState })}
    </OutlookToolBridgeContext.Provider>
  );
}
