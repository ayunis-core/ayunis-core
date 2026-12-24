import { createContext, useContext } from 'react';
import { useThread, type ConversationThreadState } from '@ayunis/chat/engine';
import { ContextHint } from '@ayunis/chat/pieces';
import type { ChatContextHint } from '@ayunis/chat/surface';
import {
  SystemMessage,
  Thread,
  UserMessage,
  useMessage,
  type ThreadRootProps,
} from '@ayunis/chat/ui';
import {
  ChatConversationHeader,
  type ChatArtifactPanelToggle,
} from './ChatConversationHeader';
import { ChatConversationComposer } from './ChatConversationComposer';
import {
  ChatConversationLoadError,
  ChatConversationLoading,
} from './ChatConversationStates';

export interface ChatConversationProps {
  readonly sessionKey: string;
  /** The thread's tool cards, client tools and the host's reactions to its parts. */
  readonly root: Pick<ThreadRootProps, 'toolCards' | 'clientTools' | 'events'>;
  readonly artifactPanel: ChatArtifactPanelToggle;
  readonly contextHint: ChatContextHint;
  readonly onCreateWorkspace: (threadId: string) => void;
}

/** The chat of the surrounding `ThreadProvider`: its header, messages and composer. */
export function ChatConversation(props: ChatConversationProps) {
  const thread = useThread();
  if (thread.kind === 'thread') {
    return <ChatConversationView {...props} state={thread} />;
  }
  if (thread.kind === 'loading' && thread.failed) {
    return <ChatConversationLoadError onRetry={thread.retry} />;
  }
  return <ChatConversationLoading />;
}

const ContextHintContext = createContext<ChatContextHint | null>(null);

function FirstTurnHint() {
  const hint = useContext(ContextHintContext);
  const { isFirstUserTurn } = useMessage();
  return hint && isFirstUserTurn ? <ContextHint hint={hint} /> : null;
}

/** A prompt, after the context hint when it is the chat's first. */
function HintedUserMessage() {
  return (
    <>
      <FirstTurnHint />
      <UserMessage />
    </>
  );
}

function HintedSystemMessage() {
  return (
    <>
      <FirstTurnHint />
      <SystemMessage />
    </>
  );
}

const HINTED_MESSAGES = {
  UserMessage: HintedUserMessage,
  SystemMessage: HintedSystemMessage,
};

function ChatConversationView({
  sessionKey,
  root,
  artifactPanel,
  contextHint,
  onCreateWorkspace,
  state,
}: ChatConversationProps & { readonly state: ConversationThreadState }) {
  return (
    <Thread.Root {...root}>
      <Thread.Viewport>
        <ContextHintContext.Provider value={contextHint}>
          <Thread.Messages components={HINTED_MESSAGES} />
        </ContextHintContext.Provider>
      </Thread.Viewport>
      <Thread.Header>
        <ChatConversationHeader
          sessionKey={sessionKey}
          thread={state.thread}
          title={state.title}
          artifactPanel={artifactPanel}
          onCreateWorkspace={onCreateWorkspace}
        />
      </Thread.Header>
      <Thread.Footer>
        <Thread.ScrollToBottom />
        <ChatConversationComposer thread={state} />
      </Thread.Footer>
    </Thread.Root>
  );
}
