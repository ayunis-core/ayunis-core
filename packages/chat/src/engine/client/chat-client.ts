import type { QueryKey } from '@tanstack/react-query';
import type {
  AcademyAccessStatusResponseDto,
  AccessibleEnvironmentResponseDto,
  ActiveThreadRunResponseDto,
  ChatStartDefaultsResponseDto,
  CreateThreadDto,
  DefaultModelSelectionResponseDto,
  EmbeddingModelEnabledResponseDto,
  FeatureTogglesResponseDto,
  GetThreadResponseDto,
  GetThreadsResponseDto,
  ModelModeResolutionResponseDto,
  PermittedLanguageModelResponseDto,
  PiiMaskResponseDto,
  SourceCitationResponseDto,
  SourceProcessingProgressDto,
  SourceResponseDto,
  SynthesizeSpeechDto,
  ThreadsControllerFindAllParams,
  TranscriptionResponseDto,
} from '@ayunis/api-client/schemas';
import type { RunEndpoints } from '#/engine/runs/run-endpoints.ts';

/**
 * The query keys of the chat's data. Hosts that refresh the chat's caches
 * themselves rely on them, so an adapter keeps them stable.
 */
export interface ChatQueryKeys {
  readonly thread: (threadId: string) => QueryKey;
  /** Without params, the prefix of every page of the history. */
  readonly threads: (params?: ThreadsControllerFindAllParams) => QueryKey;
  /** Every list that shows chats, refreshed after a rename or deletion. */
  readonly threadLists: () => readonly QueryKey[];
  readonly activeRuns: () => QueryKey;
  readonly processingProgress: (threadId: string) => QueryKey;
  readonly sourceCitation: (threadId: string, chunkId: string) => QueryKey;
  readonly permittedModels: () => QueryKey;
  readonly modelModes: () => QueryKey;
  readonly defaultModelSelection: () => QueryKey;
  readonly chatStartDefaults: () => QueryKey;
  readonly featureToggles: () => QueryKey;
  readonly academyStatus: () => QueryKey;
  readonly embeddingModelEnabled: () => QueryKey;
  readonly accessibleEnvironments: () => QueryKey;
  readonly capabilities: () => QueryKey;
}

export interface ChatThreadsClient {
  readonly list: (
    params: ThreadsControllerFindAllParams,
    signal?: AbortSignal,
  ) => Promise<GetThreadsResponseDto>;
  readonly get: (
    threadId: string,
    signal?: AbortSignal,
  ) => Promise<GetThreadResponseDto>;
  readonly create: (
    thread: CreateThreadDto,
    signal?: AbortSignal,
  ) => Promise<GetThreadResponseDto>;
  readonly rename: (
    threadId: string,
    title: string,
    signal?: AbortSignal,
  ) => Promise<void>;
  readonly delete: (threadId: string, signal?: AbortSignal) => Promise<void>;
  readonly addKnowledgeBase: (
    threadId: string,
    knowledgeBaseId: string,
    signal?: AbortSignal,
  ) => Promise<void>;
  readonly addIntegration: (
    threadId: string,
    integrationId: string,
    signal?: AbortSignal,
  ) => Promise<void>;
  readonly unmaskPii: (
    threadId: string,
    maskId: string,
  ) => Promise<PiiMaskResponseDto[]>;
  readonly sourceCitation: (
    threadId: string,
    chunkId: string,
    signal?: AbortSignal,
  ) => Promise<SourceCitationResponseDto>;
}

/**
 * An image of a sent message: an address the page loads itself, or one the
 * client fetches because the page can't send the session's credentials.
 */
export type ChatMessageImageSource =
  | { readonly kind: 'url'; readonly url: string }
  | {
      readonly kind: 'fetch';
      readonly fetch: (signal: AbortSignal) => Promise<Blob | undefined>;
    };

export interface ChatMessagesClient {
  readonly edit: (
    threadId: string,
    messageId: string,
    text: string,
  ) => Promise<void>;
  readonly image: (
    threadId: string,
    messageId: string,
    index: number,
  ) => ChatMessageImageSource;
}

export interface ChatRunsClient extends RunEndpoints {
  readonly active: (
    signal?: AbortSignal,
  ) => Promise<ActiveThreadRunResponseDto[]>;
}

export interface ChatSourcesClient {
  /** Stores the file with the chat; resolves with the sources it added. */
  readonly upload: (
    threadId: string,
    file: File,
    signal: AbortSignal,
    onProgress?: (fraction: number) => void,
  ) => Promise<SourceResponseDto[]>;
  readonly remove: (threadId: string, sourceId: string) => Promise<void>;
  readonly processingProgress: (
    threadId: string,
    signal?: AbortSignal,
  ) => Promise<SourceProcessingProgressDto[]>;
}

/** What the session may use; a part without its capability shows nothing. */
export interface ChatCapabilities {
  /** Attaching documents to a chat, which needs an embedding model. */
  readonly documentUploads: boolean;
  /** Dictating a message. */
  readonly voice: boolean;
  readonly readAloud: boolean;
  /** More than one model to choose from. */
  readonly modelChoice: boolean;
}

/** What the session may use and starts a chat with. */
export interface ChatSessionClient {
  readonly permittedModels: (
    signal?: AbortSignal,
  ) => Promise<PermittedLanguageModelResponseDto[]>;
  readonly modelModes: (
    signal?: AbortSignal,
  ) => Promise<ModelModeResolutionResponseDto[]>;
  readonly defaultModelSelection: (
    signal?: AbortSignal,
  ) => Promise<DefaultModelSelectionResponseDto>;
  readonly chatStartDefaults: (
    signal?: AbortSignal,
  ) => Promise<ChatStartDefaultsResponseDto>;
  readonly featureToggles: (
    signal?: AbortSignal,
  ) => Promise<FeatureTogglesResponseDto>;
  readonly academyStatus: (
    signal?: AbortSignal,
  ) => Promise<AcademyAccessStatusResponseDto>;
  readonly embeddingModelEnabled: (
    signal?: AbortSignal,
  ) => Promise<EmbeddingModelEnabledResponseDto>;
  readonly accessibleEnvironments: (
    signal?: AbortSignal,
  ) => Promise<AccessibleEnvironmentResponseDto[]>;
  readonly capabilities: (signal?: AbortSignal) => Promise<ChatCapabilities>;
}

/** The chat's only connection to the backend; the surface passes it in. */
export interface ChatClient {
  readonly keys: ChatQueryKeys;
  readonly threads: ChatThreadsClient;
  readonly messages: ChatMessagesClient;
  readonly runs: ChatRunsClient;
  readonly sources: ChatSourcesClient;
  readonly session: ChatSessionClient;
  readonly transcribe: (
    audio: File,
    signal: AbortSignal,
  ) => Promise<TranscriptionResponseDto>;
  /** Streams the audio, so playback can start on its first chunk. */
  readonly speech: (
    speech: SynthesizeSpeechDto,
    signal: AbortSignal,
  ) => Promise<ReadableStream<Uint8Array>>;
}
