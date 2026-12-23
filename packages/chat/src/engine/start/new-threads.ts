import type { GetThreadResponseDto } from '@ayunis/api-client/schemas';
import type { ChatClient } from '#/engine/client/chat-client.ts';
import type { ChatRunLifecycle } from '#/engine/runs/run-lifecycle.ts';
import {
  prepareChat,
  type ChatStartOptions,
  type ChatStartRequest,
} from './chat-start';

/**
 * `creating` while the chat, its files and resources are set up; `created`
 * once its first message is on its way.
 */
export type NewThreadStatus = 'idle' | 'creating' | 'created';

/** A chat a new chat's first message created. */
export interface ChatCreatedThread {
  readonly thread: GetThreadResponseDto;
  readonly options: ChatStartOptions;
  readonly skillId?: string;
  readonly sources: readonly { readonly name: string }[];
}

export interface NewThreadHandlers {
  readonly onCreated: (created: ChatCreatedThread) => void;
  readonly onFailed: (error: unknown) => void;
}

type Entry =
  | { readonly status: 'creating'; readonly attempt: AbortController }
  | { readonly status: 'created'; readonly threadId: string };

function createdThread(
  thread: GetThreadResponseDto,
  {
    thread: create,
    knowledgeBases,
    integrations,
    ...request
  }: ChatStartRequest,
): ChatCreatedThread {
  return {
    thread,
    options: { thread: create, knowledgeBases, integrations },
    skillId: request.skillId,
    sources: request.sources.map(({ name }) => ({ name })),
  };
}

/** Sends the first message: held while the chat's files are processing. */
function sendFirstMessage(
  runs: ChatRunLifecycle,
  threadId: string,
  request: ChatStartRequest,
) {
  const run = {
    threadId,
    text: request.text,
    images: request.images,
    skillId: request.skillId,
    voiceInput: request.voiceInput,
    context: request.context,
  };
  // Processing has no time limit: the chat sends once its files are ready.
  if (request.sources.length > 0) runs.deferThreadRun(run);
  else runs.startThreadRun(run);
}

/** The new chats' entries by scope key, and who listens to them. */
function createEntries() {
  const entries = new Map<string, Entry>();
  const released = new Set<string>();
  const listeners = new Set<() => void>();
  const notify = () => listeners.forEach((listener) => listener());
  return {
    entries,
    released,
    listeners,
    notify,
    /** Keeps the entry, or forgets the start once its scope is gone. */
    settle(key: string, entry?: Entry) {
      if (!entry || released.has(key)) {
        entries.delete(key);
        released.delete(key);
      } else {
        entries.set(key, entry);
      }
      notify();
    },
  };
}

type Entries = ReturnType<typeof createEntries>;

async function startThread(
  { client, runs, store }: Session,
  key: string,
  request: ChatStartRequest,
  handlers: NewThreadHandlers,
): Promise<void> {
  if (store.entries.has(key)) return;
  const attempt = new AbortController();
  const entry = { status: 'creating' as const, attempt };
  store.entries.set(key, entry);
  store.notify();
  const isCurrent = () => store.entries.get(key) === entry;
  try {
    const thread = await prepareChat(client, request, attempt.signal);
    if (!isCurrent()) return;
    sendFirstMessage(runs, thread.id, request);
    store.settle(key, { status: 'created', threadId: thread.id });
    handlers.onCreated(createdThread(thread, request));
  } catch (error) {
    if (!isCurrent()) return;
    store.settle(key);
    if (!attempt.signal.aborted) handlers.onFailed(error);
  }
}

/** Stops creating the chat, or cancels its first message's run. */
function stopThread({ runs, store }: Session, key: string) {
  const entry = store.entries.get(key);
  if (!entry) return;
  store.entries.delete(key);
  store.released.delete(key);
  if (entry.status === 'creating') {
    entry.attempt.abort();
  } else {
    runs.cancelStartedThreadRun(entry.threadId);
    runs.cancelDeferredThreadRun(entry.threadId);
  }
  store.notify();
}

interface Session {
  readonly client: ChatClient;
  readonly runs: ChatRunLifecycle;
  readonly store: Entries;
}

/**
 * The session's new chats, each by the key of the new-chat scope that
 * started it. A start lives here rather than in its view: it keeps going
 * when the view closes, until the chat exists or the start is stopped.
 */
export function createNewThreads(client: ChatClient, runs: ChatRunLifecycle) {
  const store = createEntries();
  const { entries, released, listeners, notify } = store;
  const session: Session = { client, runs, store };
  const stop = (key: string) => stopThread(session, key);
  return {
    start: (
      key: string,
      request: ChatStartRequest,
      handlers: NewThreadHandlers,
    ) => startThread(session, key, request, handlers),
    stop,
    status: (key: string): NewThreadStatus =>
      entries.get(key)?.status ?? 'idle',
    /** The scope closed; a start still creating its chat finishes first. */
    release(this: void, key: string) {
      if (entries.get(key)?.status === 'creating') released.add(key);
      else if (entries.delete(key)) notify();
    },
    /** Stops every new chat still being created, e.g. when a pane leaves its new chat. */
    stopCreating(this: void) {
      for (const [key, entry] of entries) {
        if (entry.status === 'creating') stop(key);
      }
    },
    subscribe(this: void, listener: () => void) {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    },
    reset(this: void) {
      for (const entry of entries.values()) {
        if (entry.status === 'creating') entry.attempt.abort();
      }
      entries.clear();
      released.clear();
      notify();
    },
  };
}

export type NewThreads = ReturnType<typeof createNewThreads>;
