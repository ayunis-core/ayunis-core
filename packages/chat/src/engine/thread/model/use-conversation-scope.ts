import { useCallback, useRef } from 'react';
import type { GetThreadResponseDto } from '@ayunis/api-client/schemas';
import type { ComposerHandle } from '#/engine/composer/composer-handle.ts';
import { useChatDraft } from '#/engine/drafts/use-chat-draft.ts';
import { useChatRuntime } from '#/engine/runtime/chat-runtime-provider.tsx';
import type { ChatRunLifecycle } from '#/engine/runs/run-lifecycle.ts';
import type { SendMessageInput } from '#/engine/runs/use-chat-run-lifecycle.ts';
import type { ClientToolDispatch } from '#/engine/tools/client-tool-dispatch.ts';
import {
  hasProcessingSource,
  useActiveRun,
} from '#/engine/thread/api/use-conversation-thread.ts';
import type {
  ConversationRuntime,
  ConversationRuntimeAdapters,
  ThreadRunEvents,
} from '#/engine/thread/thread-run-events.ts';
import { useConversationRun } from './use-conversation-run';
import { useConversationSubmission } from './use-conversation-submission';

export interface ConversationScopeOptions<Context, Outcome> {
  readonly thread: GetThreadResponseDto;
  readonly clientTools?: ClientToolDispatch<Context, Outcome>;
  readonly events?: ThreadRunEvents;
  readonly messageContext?: () => unknown;
}

/** Mirrors the session's runs into the thread's submission state. */
function useSubmissionAdapters(
  lifecycle: ChatRunLifecycle,
  events: ThreadRunEvents = {},
): ConversationRuntimeAdapters {
  const onStartedRun = useCallback<
    NonNullable<ConversationRuntimeAdapters['onStartedRun']>
  >(
    (threadId, run, messageAlreadyLoaded) => {
      lifecycle.startSubmission(threadId, {
        text: run.text,
        images: run.images,
      });
      if (messageAlreadyLoaded) lifecycle.clearPendingSubmission(threadId);
    },
    [lifecycle],
  );
  return {
    onThreadState: events.onThreadState,
    onRunError: events.onRunError,
    observeRun: events.observeRun,
    onUnauthorized: events.onUnauthorized,
    onError: events.onError,
    onMessageReceived: lifecycle.clearPendingSubmission,
    onStartedRun,
    onRunSettled: (threadId, outcome) => {
      lifecycle.completeSubmission(threadId, outcome.failed);
      events.onRunSettled?.(threadId, outcome);
    },
  };
}

function useConversationRuntime<Context, Outcome>(
  lifecycle: ChatRunLifecycle,
  options: ConversationScopeOptions<Context, Outcome>,
): ConversationRuntime<Context, Outcome> {
  const { client } = useChatRuntime();
  const adapters = useSubmissionAdapters(lifecycle, options.events);
  const activeRun = useActiveRun(lifecycle, options.thread.id);
  return {
    thread: options.thread,
    activeRun,
    transport: client.runs,
    clientTools: options.clientTools,
    adapters,
    messageContext: options.messageContext,
  };
}

type ConversationRun = ReturnType<typeof useConversationRun>;

interface ComposerActions {
  readonly lifecycle: ChatRunLifecycle;
  readonly thread: GetThreadResponseDto;
  readonly run: ConversationRun;
  readonly messageContext?: () => unknown;
  readonly hasProcessingSources: boolean;
  readonly isDeferred: boolean;
  readonly canCancel: boolean;
}

/**
 * The composer empties as soon as a message is sent; a message that fails
 * comes back into it. While files are processing the message waits for them.
 */
function composerSend({
  lifecycle,
  thread,
  run,
  messageContext,
  hasProcessingSources,
}: ComposerActions) {
  return (input: SendMessageInput, accepted: () => void) => {
    accepted();
    lifecycle.startSubmission(thread.id, {
      text: input.text,
      images: input.images?.map(({ file }) => file),
    });
    if (hasProcessingSources) {
      lifecycle.deferThreadRun({
        threadId: thread.id,
        text: input.text,
        images: input.images ?? [],
        skillId: input.skillId,
        voiceInput: input.voiceInput,
        messageCountBeforeSend: thread.messages.length,
        context: messageContext?.(),
      });
      return;
    }
    void run.send(input, () => undefined);
  };
}

/** Stops a running answer, or takes back a message still waiting for its files. */
function composerStop({
  lifecycle,
  thread,
  run,
  isDeferred,
  canCancel,
}: ComposerActions) {
  const canStopRun = run.isRunCancellable && canCancel;
  if (!canStopRun && !isDeferred) return undefined;
  return () => {
    if (lifecycle.cancelDeferredThreadRun(thread.id)) {
      lifecycle.completeSubmission(thread.id, true);
      return;
    }
    if (canStopRun || (canCancel && lifecycle.isThreadRunActive(thread.id))) {
      run.stop();
      lifecycle.resetSubmission(thread.id);
    }
  };
}

function threadState(
  thread: GetThreadResponseDto,
  run: ConversationRun,
  submission: ReturnType<typeof useConversationSubmission>,
  hasProcessingSources: boolean,
) {
  return {
    kind: 'thread' as const,
    threadId: thread.id,
    thread,
    messages: run.messages,
    piiMasks: run.piiMasks,
    title: run.threadTitle,
    isStreaming: run.isStreaming,
    isCompacting: run.isCompacting,
    isCheckingForRun: run.isCheckingForRun,
    isRunCancellable: run.isRunCancellable,
    hasProcessingSources,
    pendingSubmission: submission.pendingSubmission,
    isDeferred: submission.isDeferred,
    decide: run.sendToolCallDecisions,
    submitToolResult: run.submitToolResult,
    regenerate: run.regenerate,
    stop: run.stop,
  };
}

/** An existing chat: its run, the message on its way, and its composer. */
export function useConversationScope<Context, Outcome>(
  options: ConversationScopeOptions<Context, Outcome>,
) {
  const { thread } = options;
  const runtime = useChatRuntime();
  const lifecycle = runtime.runs;
  const run = useConversationRun(
    lifecycle,
    useConversationRuntime(lifecycle, options),
  );
  const composerRef = useRef<ComposerHandle>(null);
  const hasProcessingSources = hasProcessingSource(thread);
  const submission = useConversationSubmission(lifecycle, {
    threadId: thread.id,
    isStreaming: run.isStreaming,
    hasProcessingSources,
    restore: ({ text, images }) =>
      composerRef.current?.restoreFailedSubmission(text, [...(images ?? [])]),
    resumeStartedRun: run.resumeStartedRun,
  });
  const draft = useChatDraft(thread.id, runtime.drafts);
  const actions: ComposerActions = {
    lifecycle,
    thread,
    run,
    messageContext: options.messageContext,
    hasProcessingSources,
    isDeferred: submission.isDeferred,
    canCancel: Boolean(runtime.client.runs.cancel),
  };
  return {
    thread: threadState(thread, run, submission, hasProcessingSources),
    composer: {
      kind: 'thread' as const,
      ref: composerRef,
      draft,
      isSubmitting: !run.isStreaming && submission.pendingSubmission !== null,
      send: composerSend(actions),
      stop: composerStop(actions),
    },
  };
}
