import type {
  CreateThreadDto,
  GetThreadResponseDto,
  ModelMode,
} from '@ayunis/api-client/schemas';
import type { ChatClient } from '#/engine/client/chat-client.ts';
import { sourceUploadErrorKey } from '#/engine/lib/composer-errors.ts';
import type { ThreadRunStart } from '#/engine/runs/started-thread-run.ts';
import type { SendMessageInput } from '#/engine/runs/use-chat-run-lifecycle.ts';
import { apiErrorCode } from '#/engine/lib/api-error-code.ts';

type ThreadSource = GetThreadResponseDto['sources'][number];

/** A file queued for a chat that doesn't exist yet. */
export interface NewChatSourceFile {
  readonly id: string;
  readonly name: string;
  readonly type: 'text' | 'data';
  readonly file: File;
}

export type NewChatSourceStatus =
  /** `progress` is the fraction of bytes stored so far, 0..1. */
  | { readonly kind: 'uploading'; readonly progress: number }
  | { readonly kind: 'processing' }
  | { readonly kind: 'failed'; readonly message: string };

export interface ChatResourceSummary {
  readonly id: string;
  readonly name: string;
}

/** Passed to the client as they are when the chat is created. */
export type ChatThreadCreateOptions = Omit<
  CreateThreadDto,
  'modelId' | 'mode' | 'isAnonymous'
>;

/** What the host starts a new chat with, besides its first message. */
export interface ChatStartOptions {
  readonly thread?: ChatThreadCreateOptions;
  /** Attached to the chat before its first message is sent. */
  readonly knowledgeBases?: readonly ChatResourceSummary[];
  readonly integrations?: readonly ChatResourceSummary[];
}

/** Everything a new chat starts with. */
export interface ChatStartRequest extends ChatStartOptions {
  readonly text: string;
  readonly images: ThreadRunStart['images'];
  readonly modelId?: string;
  /** The backend binds the model the mode resolves to. */
  readonly mode?: ModelMode;
  readonly isAnonymous: boolean;
  readonly skillId?: string;
  readonly voiceInput?: boolean;
  readonly sources: readonly NewChatSourceFile[];
  readonly onSourceStatus?: (
    sourceId: string,
    status: NewChatSourceStatus,
  ) => void;
  /** The host's context when the user sent the message. */
  readonly context?: unknown;
}

/** What a new chat's composer sends: the message, its model and files. */
export interface NewChatStart extends SendMessageInput {
  readonly modelId?: string;
  readonly mode?: ModelMode;
  readonly isAnonymous: boolean;
  readonly sources: readonly NewChatSourceFile[];
  readonly onSourceStatus: (
    sourceId: string,
    status: NewChatSourceStatus,
  ) => void;
}

export function chatStartRequest(
  start: NewChatStart,
  options: ChatStartOptions,
  context: unknown,
): ChatStartRequest {
  return {
    ...options,
    text: start.text,
    images: start.images ?? [],
    modelId: start.mode ? undefined : start.modelId,
    mode: start.mode,
    isAnonymous: start.isAnonymous,
    skillId: start.skillId,
    voiceInput: start.voiceInput,
    sources: start.sources,
    onSourceStatus: start.onSourceStatus,
    context,
  };
}

/** A step of the preparation failed; its translation key says which. */
export class ChatStartError extends Error {
  constructor(
    readonly messageKey: {
      readonly ns: 'chat' | 'common';
      readonly key: string;
    },
    readonly cause: unknown,
  ) {
    super(messageKey.key);
  }
}

async function createThread(
  client: ChatClient,
  request: ChatStartRequest,
  signal: AbortSignal,
): Promise<GetThreadResponseDto> {
  try {
    return await client.threads.create(
      {
        ...request.thread,
        modelId: request.modelId,
        mode: request.mode,
        isAnonymous: request.isAnonymous,
      },
      signal,
    );
  } catch (error) {
    const key =
      apiErrorCode(error) === 'MODEL_MODE_UNAVAILABLE'
        ? 'chat.errorModeUnavailable'
        : 'chat.errorSendMessage';
    throw new ChatStartError({ ns: 'chat', key }, error);
  }
}

async function uploadSource(
  client: ChatClient,
  threadId: string,
  source: NewChatSourceFile,
  report: (status: NewChatSourceStatus) => void,
  signal: AbortSignal,
): Promise<ThreadSource[]> {
  let reported = 0;
  try {
    const added = await client.sources.upload(
      threadId,
      source.file,
      signal,
      (progress) => {
        // A retried part reports from zero again; never show it going back.
        reported = Math.max(reported, progress);
        report({ kind: 'uploading', progress: reported });
      },
    );
    report({ kind: 'processing' });
    return added;
  } catch (error) {
    report({
      kind: 'failed',
      message: error instanceof Error ? error.message : 'Upload failed',
    });
    throw error;
  }
}

/**
 * Uploads every file to the new chat. The chat is not started without all of
 * them: one failure stops the others.
 */
async function uploadSources(
  client: ChatClient,
  threadId: string,
  request: ChatStartRequest,
  signal: AbortSignal,
): Promise<ThreadSource[]> {
  const uploads = new AbortController();
  const stop = () => uploads.abort();
  signal.addEventListener('abort', stop, { once: true });
  // Bytes still in flight after Stop must not revive the file's chip.
  const report = (sourceId: string) => (status: NewChatSourceStatus) => {
    if (!signal.aborted) request.onSourceStatus?.(sourceId, status);
  };
  request.sources.forEach(({ id }) =>
    report(id)({ kind: 'uploading', progress: 0 }),
  );
  const pending = request.sources.map((source) =>
    uploadSource(client, threadId, source, report(source.id), uploads.signal),
  );
  try {
    return (await Promise.all(pending)).flat();
  } catch (error) {
    uploads.abort();
    // Wait for the siblings' abort rejections so none surfaces as unhandled.
    await Promise.allSettled(pending);
    throw new ChatStartError(
      { ns: 'common', key: sourceUploadErrorKey(error) },
      error,
    );
  } finally {
    signal.removeEventListener('abort', stop);
  }
}

async function attachResources(
  client: ChatClient,
  threadId: string,
  request: ChatStartRequest,
  signal: AbortSignal,
): Promise<void> {
  for (const { id } of request.knowledgeBases ?? []) {
    signal.throwIfAborted();
    await client.threads
      .addKnowledgeBase(threadId, id, signal)
      .catch((error: unknown) => {
        throw new ChatStartError(
          { ns: 'chat', key: 'chat.errorAddKnowledgeBase' },
          error,
        );
      });
  }
  for (const { id } of request.integrations ?? []) {
    signal.throwIfAborted();
    await client.threads
      .addIntegration(threadId, id, signal)
      .catch((error: unknown) => {
        throw new ChatStartError(
          { ns: 'chat', key: 'chat.errorAddIntegration' },
          error,
        );
      });
  }
}

function withSources(
  thread: GetThreadResponseDto,
  added: readonly ThreadSource[],
): GetThreadResponseDto {
  const known = new Set(thread.sources.map(({ id }) => id));
  const sources = added.filter(({ id }) => !known.has(id));
  return { ...thread, sources: [...thread.sources, ...sources] };
}

/**
 * Creates the chat with its files and resources, ready for its first
 * message. The chat it returns lists the uploaded files, which are processing.
 */
export async function prepareChat(
  client: ChatClient,
  request: ChatStartRequest,
  signal: AbortSignal,
): Promise<GetThreadResponseDto> {
  let thread = await createThread(client, request, signal);
  signal.throwIfAborted();
  if (request.sources.length > 0) {
    thread = withSources(
      thread,
      await uploadSources(client, thread.id, request, signal),
    );
    signal.throwIfAborted();
  }
  await attachResources(client, thread.id, request, signal);
  signal.throwIfAborted();
  return thread;
}
