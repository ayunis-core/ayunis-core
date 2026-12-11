import type { GetThreadResponseDto } from '@/shared/api/schemas';
import type {
  ChatConfig,
  ChatEvents,
} from '@/conversation/shared/config/chat-config';
import type { ClientToolDispatch } from '@/conversation/shared/lib/client-tool-dispatch.ts';
import type { RunEndpoints } from '@/conversation/shared/lib/run-endpoints.ts';
import type { ChatRunLifecycle } from '@/conversation/shared/lib/run-lifecycle.ts';
import type { StartedThreadRun } from '@/conversation/shared/lib/started-thread-run.ts';

export type ChatThreadSnapshot = Pick<
  GetThreadResponseDto,
  'id' | 'title' | 'messages' | 'piiMasks'
> &
  Partial<
    Pick<
      GetThreadResponseDto,
      'sources' | 'isAnonymous' | 'mode' | 'permittedModelId' | 'modelId'
    >
  >;

export interface ConversationProps<Context = unknown, Outcome = unknown> {
  readonly config: ChatConfig<Context, Outcome>;
  readonly threadId: string;
  /** Shares runs with the host's own new-chat start; owned by the conversation otherwise. */
  readonly lifecycle?: ChatRunLifecycle;
}

export interface ChatActiveRunSnapshot {
  readonly run?: { readonly cancellable: boolean };
  readonly dataUpdatedAt: number;
  readonly isFetching: boolean;
}

export type ConversationRuntimeAdapters = Pick<
  ChatEvents,
  | 'onThreadState'
  | 'onRunError'
  | 'onRunSettled'
  | 'observeRun'
  | 'onMessageCopied'
  | 'onUnauthorized'
  | 'onError'
> & {
  readonly onMessageReceived?: (threadId: string) => void;
  readonly onStartedRun?: (
    threadId: string,
    run: StartedThreadRun,
    messageAlreadyLoaded: boolean,
  ) => void;
};

/** The run-facing view of a conversation, with the config's events folded in. */
export interface ConversationRuntime<Context = unknown, Outcome = unknown> {
  readonly thread: ChatThreadSnapshot;
  readonly transport: RunEndpoints;
  readonly adapters: ConversationRuntimeAdapters;
  readonly clientTools?: ClientToolDispatch<Context, Outcome>;
  readonly activeRun?: ChatActiveRunSnapshot;
}
