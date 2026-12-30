import {
  useContext,
  useEffect,
  useEffectEvent,
  useImperativeHandle,
  useMemo,
  useRef,
  type ReactNode,
  type Ref,
} from 'react';
import { cn } from '@ayunis/ui/lib/cn';
import {
  useChatRuntime,
  useComposer,
  useThread,
  type ChatStartOptions,
  type ComposerHandle,
  type ConversationComposer,
  type ConversationThreadState,
  type NewThreadComposer,
} from '#/engine/index.ts';
import { sentPrompts } from '#/shared/lib/sent-prompts.ts';
import { ProcessingGlow } from '#/widgets/composer/index.ts';
import {
  ComposerScopeContext,
  type ComposerSource,
} from '#/parts/composer/model/composer-scope.ts';
import {
  NewChatLinkContext,
  type NewChatSelection,
} from '#/parts/composer/model/new-chat-link.ts';
import { useComposerState } from '#/parts/composer/model/use-composer-state.ts';
import {
  chatModel,
  useNewChatComposer,
} from '#/parts/composer/model/use-new-chat-composer.ts';
import { useThreadComposer } from '#/parts/composer/model/use-thread-composer.ts';

export interface ComposerRootProps {
  readonly className?: string;
  readonly children?: ReactNode;
  /** A skill the message runs with; with one, a message needs no text. */
  readonly skillId?: string;
  /** A new chat's model id or `mode:<mode>`, preferred over the user's default, e.g. from a link. */
  readonly initialModel?: string;
  /** Added to, and replacing, the new chat's start options when it sends. */
  readonly startOptions?: ChatStartOptions;
}

const NO_PROMPTS: readonly string[] = [];

/**
 * The composer of the surrounding thread: a new chat's, which starts the
 * chat, or an existing chat's. Its parts read the message, its files and
 * what can be sent from here. Files dropped on it or pasted into it attach
 * to the message.
 */
export function Root(props: ComposerRootProps) {
  const composer = useComposer();
  const { threadId } = useThread();
  if (composer.kind === 'new') {
    return <NewChatRoot {...props} composer={composer} />;
  }
  // Another chat's composer starts empty, without this one's images.
  return <ThreadRoot key={threadId} {...props} composer={composer} />;
}

function useSelectionReport(
  chat: ReturnType<typeof useNewChatComposer>,
  onSelectionChange: ((selection: NewChatSelection) => void) | undefined,
) {
  const report = useEffectEvent((selection: NewChatSelection) =>
    onSelectionChange?.(selection),
  );
  const { modelId, mode, isAnonymous, canStart } = chat;
  useEffect(() => {
    report({ model: chatModel(modelId, mode), isAnonymous, canStart });
  }, [modelId, mode, isAnonymous, canStart]);
}

function NewChatRoot({
  composer,
  ...props
}: ComposerRootProps & { readonly composer: NewThreadComposer }) {
  const chat = useNewChatComposer(props.initialModel);
  const link = useContext(NewChatLinkContext);
  const inner = useRef<ComposerHandle>(null);
  useSelectionReport(chat, link?.onSelectionChange);
  useImperativeHandle(link?.composer, () => ({
    setMessage: composer.draft.setMessage,
    sendMessage: (message) => inner.current?.sendMessage(message),
    addFiles: chat.sources.add,
  }));
  const source: ComposerSource = {
    features: chat.features,
    draftId: 'new-chat',
    draft: composer.draft,
    sentPrompts: NO_PROMPTS,
    skillId: props.skillId,
    isStreaming: false,
    isSubmitting: composer.busy,
    isCheckingForRun: false,
    onSend: (input, accepted) =>
      composer.send(
        {
          ...input,
          ...chatModel(chat.modelId, chat.mode),
          isAnonymous: chat.isAnonymous,
          sources: chat.sources.files,
          onSourceStatus: chat.sources.setStatus,
        },
        accepted,
        props.startOptions,
      ),
    onStop: () => {
      composer.stop();
      chat.sources.resetStatus();
    },
  };
  return <ComposerBox {...props} source={source} handle={inner} />;
}

function useConversationThread(): ConversationThreadState {
  const thread = useThread();
  if (thread.kind !== 'thread') throw new Error('The chat is not loaded yet');
  return thread;
}

/** Sends what a host or an answer's button asks for like a typed message, while one could be sent. */
function useMessageRequestHandler(
  thread: ConversationThreadState,
  composer: ConversationComposer,
  canSend: boolean,
) {
  const { runs } = useChatRuntime();
  const { threadId } = thread;
  const ready =
    canSend &&
    !thread.isStreaming &&
    !thread.isCheckingForRun &&
    thread.pendingSubmission === null &&
    !thread.isDeferred;
  const handle = useEffectEvent((text: string): boolean => {
    if (!ready) return false;
    composer.send({ text }, () => undefined);
    return true;
  });
  useEffect(
    () => (ready ? runs.handleMessageRequests(threadId, handle) : undefined),
    [runs, threadId, ready],
  );
}

function ThreadRoot({
  composer,
  ...props
}: ComposerRootProps & { readonly composer: ConversationComposer }) {
  const thread = useConversationThread();
  const { messages, piiMasks, pendingSubmission } = thread;
  const prompts = useMemo(
    () => sentPrompts(messages, piiMasks, pendingSubmission),
    [messages, piiMasks, pendingSubmission],
  );
  const controls = useThreadComposer(thread.thread);
  useMessageRequestHandler(
    thread,
    composer,
    !controls.unavailable && !controls.features.sendDisabled,
  );
  const source: ComposerSource = {
    features: controls.features,
    draftId: thread.threadId,
    draft: composer.draft,
    sentPrompts: prompts,
    skillId: props.skillId,
    isStreaming: thread.isStreaming,
    isSubmitting: composer.isSubmitting,
    isCheckingForRun: thread.isCheckingForRun,
    onSend: composer.send,
    onStop: composer.stop,
  };
  return <ComposerBox {...props} source={source} handle={composer.ref} />;
}

function ComposerBox({
  className,
  children,
  source,
  handle,
}: ComposerRootProps & {
  readonly source: ComposerSource;
  readonly handle: Ref<ComposerHandle>;
}) {
  const container = useRef<HTMLDivElement>(null);
  const scope = useComposerState(source, container);
  useImperativeHandle(handle, () => ({
    setMessage: source.draft.setMessage,
    sendMessage: scope.submit,
    restoreFailedSubmission: (text, files) => {
      if (source.draft.message.trim() || scope.images.pendingImages.length)
        return false;
      source.draft.setMessage(text);
      if (files.length) scope.images.addImages(files);
      return true;
    },
  }));
  const processing = scope.state !== 'idle';
  return (
    <ComposerScopeContext.Provider value={scope}>
      <div
        ref={container}
        className={cn('w-full space-y-2', className)}
        data-testid="chat-input"
        data-state={scope.state}
      >
        <ProcessingGlow
          isActive={processing}
          className="chat-input-shell"
          aria-busy={processing}
          data-processing={processing ? 'true' : undefined}
        >
          {children}
        </ProcessingGlow>
      </div>
    </ComposerScopeContext.Provider>
  );
}
