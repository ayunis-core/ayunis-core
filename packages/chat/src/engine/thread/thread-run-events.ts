import type {
  GetThreadResponseDto,
  RunErrorResponseDto,
} from '@ayunis/api-client/schemas';
import type {
  RunExecutionRequest,
  RunOutcome,
} from '#/engine/runs/run-execution.ts';
import type { RunRequestObserver } from '#/engine/runs/run-lifecycle.ts';
import type { StartedThreadRun } from '#/engine/runs/started-thread-run.ts';
import type { RunEndpoints } from '#/engine/runs/run-endpoints.ts';
import type { ClientToolDispatch } from '#/engine/tools/client-tool-dispatch.ts';

/** The live state of the open chat, including what a running answer added. */
export type ChatThreadState = Pick<
  GetThreadResponseDto,
  'id' | 'title' | 'messages' | 'piiMasks'
>;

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

/** What the host learns about a chat's runs. */
export interface ThreadRunEvents {
  readonly onThreadState?: (thread: ChatThreadState) => void;
  readonly onRunError?: (error: RunErrorResponseDto) => void;
  readonly onRunSettled?: (threadId: string, outcome: RunOutcome) => void;
  readonly observeRun?: (
    request: RunExecutionRequest,
    voiceInput: boolean,
    onError?: (error: Error) => void,
  ) => RunRequestObserver | undefined;
  readonly onUnauthorized?: () => void;
  readonly onError?: (error: unknown) => void;
}

export interface ChatActiveRunSnapshot {
  readonly run?: { readonly cancellable: boolean };
  readonly dataUpdatedAt: number;
  readonly isFetching: boolean;
}

export type ConversationRuntimeAdapters = ThreadRunEvents & {
  readonly onMessageReceived?: (threadId: string) => void;
  readonly onStartedRun?: (
    threadId: string,
    run: StartedThreadRun,
    messageAlreadyLoaded: boolean,
  ) => void;
};

/** The run-facing view of a conversation, with the host's events folded in. */
export interface ConversationRuntime<Context = unknown, Outcome = unknown> {
  readonly thread: ChatThreadSnapshot;
  readonly transport: RunEndpoints;
  readonly adapters: ConversationRuntimeAdapters;
  readonly clientTools?: ClientToolDispatch<Context, Outcome>;
  readonly activeRun?: ChatActiveRunSnapshot;
  /** The host's context, captured whenever a run begins. */
  readonly messageContext?: () => unknown;
}
