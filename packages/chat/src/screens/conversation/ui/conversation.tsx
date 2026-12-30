import { createContext, useContext } from 'react';
import {
  ThreadProvider,
  useComposer,
  useThread,
  type ConversationComposer as ThreadComposerState,
  type ConversationThreadState,
} from '#/engine/index.ts';
import type {
  ChatConfig,
  ChatContextHint,
} from '#/shared/config/chat-config.ts';
import type { ConversationProps } from '#/shared/config/chat-conversation-config.ts';
import {
  SystemMessage,
  Thread,
  UserMessage,
  useMessage,
} from '#/parts/thread/index.ts';
import { ConversationHeader } from '#/widgets/conversation-header/index.ts';
import { ConversationComposer } from './conversation-composer';
import { ContextHint } from './conversation-context-hint';
import {
  ConversationLoadError,
  ConversationLoading,
} from './conversation-states';

/**
 * An existing chat: its header, messages and composer, loaded by the package
 * in the session of the surrounding `ChatRuntimeProvider`.
 */
export function Conversation<Context, Outcome>(
  props: ConversationProps<Context, Outcome>,
) {
  const { config } = props;
  return (
    <ThreadProvider
      key={config.sessionKey}
      threadId={props.threadId}
      clientTools={config.clientTools}
      events={config.events}
      messageContext={config.messageContext}
    >
      <ConversationScreen config={config} />
    </ThreadProvider>
  );
}

function ConversationScreen<Context, Outcome>({
  config,
}: Readonly<{ config: ChatConfig<Context, Outcome> }>) {
  const thread = useThread();
  if (thread.kind === 'thread') {
    return <ConversationView config={config} thread={thread} />;
  }
  if (thread.kind === 'loading' && thread.failed) {
    return <ConversationLoadError onRetry={thread.retry} />;
  }
  return <ConversationLoading />;
}

function useConversationComposer(): ThreadComposerState {
  const composer = useComposer();
  if (composer.kind !== 'thread') throw new Error('Not an existing chat');
  return composer;
}

const ContextHintContext = createContext<ChatContextHint | undefined>(
  undefined,
);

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

function ConversationView<Context, Outcome>({
  config,
  thread,
}: Readonly<{
  config: ChatConfig<Context, Outcome>;
  thread: ConversationThreadState;
}>) {
  const composer = useConversationComposer();
  return (
    <Thread.Root
      toolCards={config.toolCards}
      clientTools={config.clientTools?.registry}
      events={config.events}
    >
      <Thread.Viewport>
        <ContextHintContext.Provider value={config.contextHint}>
          <Thread.Messages
            components={config.contextHint ? HINTED_MESSAGES : undefined}
          />
        </ContextHintContext.Provider>
      </Thread.Viewport>
      <Thread.Header>
        <ConversationHeader
          config={config}
          thread={thread.thread}
          title={thread.title}
        />
      </Thread.Header>
      <Thread.Footer>
        <Thread.ScrollToBottom />
        <ConversationComposer
          key={thread.threadId}
          config={config}
          thread={thread}
          composer={composer}
        />
      </Thread.Footer>
    </Thread.Root>
  );
}
