import {
  createContext,
  useContext,
  useSyncExternalStore,
  type ReactNode,
} from 'react';
import { useChatRuntime } from '#/engine/runtime/chat-runtime-provider.tsx';
import type { ChatCreatedThread } from '#/engine/start/new-threads.ts';
import { useNewThread } from '#/engine/start/use-new-thread.ts';
import type { ClientToolDispatch } from '#/engine/tools/client-tool-dispatch.ts';
import { useConversationThread } from './api/use-conversation-thread';
import { useConversationScope } from './model/use-conversation-scope';
import type { ThreadRunEvents } from './thread-run-events';

export interface ThreadProviderProps<Context = unknown, Outcome = unknown> {
  /** `null` is a new chat; its first send creates it. */
  readonly threadId: string | null;
  /** A new chat's first send created the chat; the host opens it. */
  readonly onThreadCreated?: (created: ChatCreatedThread) => void;
  /** A new chat keeps its unsent message under this key. */
  readonly draftKey?: string;
  readonly clientTools?: ClientToolDispatch<Context, Outcome>;
  readonly events?: ThreadRunEvents;
  /** Captured when the user sends; the run's client tools receive it. */
  readonly messageContext?: () => unknown;
  readonly children: ReactNode;
}

type NewThreadScope = ReturnType<typeof useNewThread>;
type ConversationScope = ReturnType<typeof useConversationScope>;

export type NewThreadState = NewThreadScope['thread'];

/** An existing chat while it loads, or after loading it failed. */
export interface LoadingThreadState {
  readonly kind: 'loading';
  readonly threadId: string;
  readonly failed: boolean;
  readonly retry: () => void;
}

export type ConversationThreadState = ConversationScope['thread'];

export type ThreadState =
  NewThreadState | LoadingThreadState | ConversationThreadState;

export type NewThreadComposer = NewThreadScope['composer'];
export type ConversationComposer = ConversationScope['composer'];
export type ComposerState = NewThreadComposer | ConversationComposer;

const ThreadContext = createContext<ThreadState | null>(null);
const ComposerContext = createContext<ComposerState | null>(null);

/**
 * Scopes the chat below it to one thread of the session. Switching
 * `threadId` switches the thread; the session's runs go on regardless.
 */
export function ThreadProvider<Context, Outcome>(
  props: ThreadProviderProps<Context, Outcome>,
) {
  if (props.threadId === null) {
    return (
      <NewThread
        onThreadCreated={props.onThreadCreated}
        draftKey={props.draftKey}
        messageContext={props.messageContext}
      >
        {props.children}
      </NewThread>
    );
  }
  return <ExistingThread {...props} threadId={props.threadId} />;
}

function NewThread(
  props: Parameters<typeof useNewThread>[0] & { readonly children: ReactNode },
) {
  const scope = useNewThread(props);
  return (
    <ThreadContext.Provider value={scope.thread}>
      <ComposerContext.Provider value={scope.composer}>
        {props.children}
      </ComposerContext.Provider>
    </ThreadContext.Provider>
  );
}

function useIsThreadStreaming(threadId: string) {
  const { runs } = useChatRuntime();
  return useSyncExternalStore(
    runs.subscribeToActiveThreadRuns,
    runs.getActiveThreadRunIds,
    runs.getActiveThreadRunIds,
  ).has(threadId);
}

function ExistingThread<Context, Outcome>(
  props: ThreadProviderProps<Context, Outcome> & { readonly threadId: string },
) {
  const isStreaming = useIsThreadStreaming(props.threadId);
  const query = useConversationThread(props.threadId, isStreaming);
  if (query.data?.id === props.threadId) {
    return <Conversation {...props} thread={query.data} />;
  }
  const loading: LoadingThreadState = {
    kind: 'loading',
    threadId: props.threadId,
    failed: query.isError,
    retry: () => void query.refetch(),
  };
  return (
    <ThreadContext.Provider value={loading}>
      <ComposerContext.Provider value={null}>
        {props.children}
      </ComposerContext.Provider>
    </ThreadContext.Provider>
  );
}

function Conversation<Context, Outcome>(
  props: Parameters<typeof useConversationScope<Context, Outcome>>[0] & {
    readonly children: ReactNode;
  },
) {
  const scope = useConversationScope(props);
  return (
    <ThreadContext.Provider value={scope.thread}>
      <ComposerContext.Provider value={scope.composer}>
        {props.children}
      </ComposerContext.Provider>
    </ThreadContext.Provider>
  );
}

export function useThread(): ThreadState {
  const thread = useContext(ThreadContext);
  if (!thread) throw new Error('Render the chat inside a ThreadProvider');
  return thread;
}

/** The composer of the thread, once it can take a message. */
export function useComposer(): ComposerState {
  const composer = useContext(ComposerContext);
  if (!composer) throw new Error('The thread has no composer yet');
  return composer;
}
