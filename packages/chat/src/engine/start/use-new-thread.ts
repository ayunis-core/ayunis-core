import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  useSyncExternalStore,
} from 'react';
import { useTranslation } from 'react-i18next';
import { showError } from '#/engine/lib/chat-toasts.ts';
import { useChatDraft } from '#/engine/drafts/use-chat-draft.ts';
import { useChatRuntime } from '#/engine/runtime/chat-runtime-provider.tsx';
import {
  ChatStartError,
  chatStartRequest,
  type ChatStartOptions,
  type NewChatStart,
} from './chat-start';
import type { ChatCreatedThread } from './new-threads';

export interface NewThreadOptions {
  readonly onThreadCreated?: (created: ChatCreatedThread) => void;
  readonly messageContext?: () => unknown;
  /** Keeps the unsent message under this key; without it, only while open. */
  readonly draftKey?: string;
}

const NO_START_OPTIONS: ChatStartOptions = {};

function useLatest<T>(value: T) {
  const ref = useRef(value);
  useLayoutEffect(() => {
    ref.current = value;
  });
  return ref;
}

/**
 * Runs once the scope is gone, or right away when it already is: a started
 * chat's message leaves the composer only when the chat replaced the view.
 */
function useAfterUnmount() {
  const mounted = useRef(true);
  const pending = useRef<() => void>(undefined);
  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
      pending.current?.();
      pending.current = undefined;
    };
  }, []);
  const schedule = useCallback((run: () => void) => {
    if (mounted.current) pending.current = run;
    else run();
  }, []);
  const cancel = useCallback(() => {
    pending.current = undefined;
  }, []);
  return { schedule, cancel };
}

function useStartFailure() {
  const { t } = useTranslation('chat');
  const { t: tCommon } = useTranslation('common');
  return (error: unknown) => {
    if (!(error instanceof ChatStartError)) {
      showError(t('chat.errorSendMessage'));
      return;
    }
    const { ns, key } = error.messageKey;
    showError(ns === 'common' ? tCommon(key) : t(key));
  };
}

/** The key the session's runtime keeps this scope's start under, and its status. */
function useScopeStart() {
  const { newThreads } = useChatRuntime();
  const [key] = useState(() => crypto.randomUUID());
  useEffect(() => () => newThreads.release(key), [newThreads, key]);
  const status = useSyncExternalStore(
    newThreads.subscribe,
    () => newThreads.status(key),
    () => newThreads.status(key),
  );
  return { key, status };
}

/**
 * A chat without an ID yet. Its first send creates the chat and sends the
 * message there, then reports the chat; the session holds that start, so it
 * goes on when the scope closes. Stop withdraws the start.
 */
export function useNewThread(options: NewThreadOptions) {
  const runtime = useChatRuntime();
  const { newThreads } = runtime;
  const { key, status } = useScopeStart();
  const [startOptions, setStartOptions] = useState(NO_START_OPTIONS);
  const draft = useChatDraft(options.draftKey, runtime.drafts);
  const latest = useLatest(options);
  const afterUnmount = useAfterUnmount();
  const fail = useStartFailure();

  /** `options` add to, and replace, the composer's start options. */
  function send(
    start: NewChatStart,
    accepted?: () => void,
    options?: ChatStartOptions,
  ) {
    void newThreads.start(
      key,
      chatStartRequest(
        start,
        { ...startOptions, ...options },
        latest.current.messageContext?.(),
      ),
      {
        onCreated(created) {
          if (accepted) afterUnmount.schedule(accepted);
          latest.current.onThreadCreated?.(created);
        },
        onFailed: fail,
      },
    );
  }

  function stop() {
    newThreads.stop(key);
    afterUnmount.cancel();
  }

  return {
    thread: { kind: 'new' as const, threadId: null, status, stop },
    composer: {
      kind: 'new' as const,
      draft,
      startOptions,
      setStartOptions,
      busy: status !== 'idle',
      send,
      stop,
    },
  };
}
