import {
  answeredToolCallIds,
  hasPendingToolApproval,
  latestToolMessages,
  listClientToolCalls,
  type ClientToolMessage,
} from './client-tool-messages';
import {
  executeToolBatch,
  expectsResult,
  pendingClientToolResults,
  registeredCalls,
  type ClientToolDispatch,
  type ClientToolResult,
} from './client-tool-dispatch';
import type { RunClient } from './create-run-client';
type ChatRunLifecycle = Pick<
  RunClient,
  'deferredClientTools' | 'isThreadRunActive'
>;
import type { DeferredClientTools } from './deferred-client-tools';
import type { ClientToolCall } from './client-tools';

export interface ClientToolLifecycleOptions<Context, Outcome> {
  readonly threadId: string;
  readonly messages: readonly ClientToolMessage[];
  readonly isStreaming: boolean;
  readonly isCheckingForRun: boolean;
  readonly dispatch?: ClientToolDispatch<Context, Outcome>;
  readonly sendToolResult: (result: ClientToolResult) => Promise<void>;
}

export interface ClientToolScope {
  readonly enabled: boolean;
  readonly threadId: string;
  readonly session: AbortSignal;
  readonly handled: Set<string>;
  mounted: boolean;
  batch?: AbortController;
}

export interface ClientToolCompletion {
  readonly scope: ClientToolScope;
  readonly failed: boolean;
  readonly reopened?: boolean;
  readonly deferred?: DeferredClientTools;
}

export type ClientToolRunEndReason = 'reattach-failed' | 'followed';

function scopeIsCurrent(scope: ClientToolScope) {
  return scope.mounted && !scope.session.aborted;
}

function canFinishBatch(scope: ClientToolScope, signal: AbortSignal): boolean {
  return scopeIsCurrent(scope) && !signal.aborted;
}

function initializeScope<Context, Outcome>(
  scope: ClientToolScope,
  { dispatch, messages }: ClientToolLifecycleOptions<Context, Outcome>,
  reopenedThread: boolean,
  deferred: DeferredClientTools | undefined,
): ClientToolCompletion | undefined {
  if (!dispatch) return;
  const awaiting = pendingToolsOnOpen(
    dispatch,
    messages,
    reopenedThread,
    deferred,
  );
  for (const { id } of registeredCalls(messages, dispatch)) {
    if (!awaiting?.callIds.has(id)) scope.handled.add(id);
  }
  if (awaiting?.callIds.size) {
    return {
      scope,
      failed: false,
      reopened: true,
      deferred: awaiting.deferred,
    };
  }
}

function pendingToolsOnOpen<Context, Outcome>(
  dispatch: ClientToolDispatch<Context, Outcome>,
  messages: readonly ClientToolMessage[],
  reopenedThread: boolean,
  deferred: DeferredClientTools | undefined,
) {
  const resume = dispatch.resumeOnOpen?.();
  if (resume === false) return;
  if (deferred) {
    if (Object.is(deferred.contextKey, dispatch.contextKey)) {
      return { callIds: deferred.callIds, deferred };
    }
    return;
  }
  if (reopenedThread && resume) {
    return {
      callIds: new Set(
        pendingClientToolResults(messages, dispatch).map(({ id }) => id),
      ),
      deferred: undefined,
    };
  }
}

function dispatchCompletedRun<Context, Outcome>(
  completion: ClientToolCompletion,
  {
    dispatch,
    messages,
    sendToolResult,
  }: ClientToolLifecycleOptions<Context, Outcome>,
): Promise<void> | undefined {
  const { scope } = completion;
  if (!dispatch) return;
  const calls = takeUnhandledCalls(completion, messages, dispatch);
  if (completion.failed || calls.length === 0) return;
  const batch = new AbortController();
  scope.batch?.abort();
  scope.batch = batch;
  return runBatch(scope, batch.signal, { calls, dispatch, sendToolResult });
}

async function runBatch<Context, Outcome>(
  scope: ClientToolScope,
  signal: AbortSignal,
  {
    calls,
    dispatch,
    sendToolResult,
  }: {
    calls: readonly ClientToolCall[];
    dispatch: ClientToolDispatch<Context, Outcome>;
    sendToolResult: (result: ClientToolResult) => Promise<void>;
  },
): Promise<void> {
  try {
    dispatch.onCalls?.(calls);
    const result = await executeToolBatch(calls, dispatch, signal);
    if (result && canFinishBatch(scope, signal)) {
      await sendToolResult(result);
    }
  } catch (error) {
    if (canFinishBatch(scope, signal)) {
      console.error('Unable to finish client tool calls', error);
    }
  }
}

function retainsReopenedCompletion(
  lifecycle: ChatRunLifecycle,
  scope: ClientToolScope,
  current: ClientToolCompletion | null,
  reason: ClientToolRunEndReason | undefined,
): boolean {
  if (current?.scope !== scope || !current.reopened) return false;
  if (reason === 'reattach-failed') return true;
  return (
    reason === 'followed' &&
    current.deferred !== undefined &&
    lifecycle.deferredClientTools.get(scope.threadId) === current.deferred
  );
}

function reconsiderFollowedCalls<Context, Outcome>(
  scope: ClientToolScope,
  { dispatch, messages }: ClientToolLifecycleOptions<Context, Outcome>,
  followed: boolean,
) {
  if (!followed || !dispatch) return;
  for (const { id } of pendingClientToolResults(messages, dispatch)) {
    scope.handled.delete(id);
  }
}

function takeUnhandledCalls<Context, Outcome>(
  { scope, reopened, deferred }: ClientToolCompletion,
  messages: readonly ClientToolMessage[],
  dispatch: ClientToolDispatch<Context, Outcome>,
) {
  const candidates = reopened
    ? pendingClientToolResults(messages, dispatch)
    : registeredCalls(messages, dispatch);
  const calls = candidates.filter(
    ({ id }) =>
      !scope.handled.has(id) && (!deferred || deferred.callIds.has(id)),
  );
  for (const { id } of calls) scope.handled.add(id);
  const answered = answeredToolCallIds(messages);
  return calls.filter(
    (call) => !expectsResult(call, dispatch) || !answered.has(call.id),
  );
}

function canResumeInScope(
  previous: ClientToolScope | null,
  scope: ClientToolScope,
): boolean {
  return (
    previous === null ||
    (previous.session === scope.session && previous.threadId !== scope.threadId)
  );
}

function settleCompletion<Context, Outcome>(
  lifecycle: ChatRunLifecycle,
  options: ClientToolLifecycleOptions<Context, Outcome>,
  completion: ClientToolCompletion,
  settled: { current: ClientToolCompletion | null },
): void {
  const canDispatch = options.dispatch?.canDispatch?.() !== false;
  if (completion.reopened && !canDispatch) return;
  if (!claimDeferredTools(lifecycle, completion, options.messages)) return;
  settled.current = completion;
  if (canDispatch) void dispatchCompletedRun(completion, options);
}

function claimDeferredTools(
  lifecycle: ChatRunLifecycle,
  { scope, deferred }: ClientToolCompletion,
  messages: readonly ClientToolMessage[],
): boolean {
  if (!deferred) return true;
  if (lifecycle.deferredClientTools.get(scope.threadId) !== deferred)
    return false;
  // The host may render a cached snapshot before the completed turn is loaded.
  if (!listClientToolCalls(messages).some(({ id }) => deferred.callIds.has(id)))
    return false;
  lifecycle.deferredClientTools.delete(scope.threadId);
  return true;
}

export function createClientToolScope(
  threadId: string,
  session: AbortSignal,
  enabled = true,
): ClientToolScope {
  return { threadId, session, enabled, handled: new Set(), mounted: false };
}

export function createClientToolCoordinator<Context, Outcome>(
  lifecycle: ChatRunLifecycle,
) {
  const opened = { current: null as ClientToolScope | null };
  const settled = { current: null as ClientToolCompletion | null };
  return {
    mount: (
      scope: ClientToolScope,
      latest: { current: ClientToolLifecycleOptions<Context, Outcome> },
      complete: (next: ClientToolCompletion | null) => void,
    ) => mountToolScope(lifecycle, scope, latest, opened, complete),
    beginRun: (
      scope: ClientToolScope,
      options: ClientToolLifecycleOptions<Context, Outcome>,
      takesOver: boolean,
      complete: (next: ClientToolCompletion | null) => void,
    ) => beginClientToolRun(lifecycle, scope, options, takesOver, complete),
    runEnded: (
      scope: ClientToolScope,
      options: ClientToolLifecycleOptions<Context, Outcome>,
      status: { failed: boolean; reason?: ClientToolRunEndReason },
    ) => finishClientToolRun(lifecycle, scope, options, status),
    dispatch: (
      scope: ClientToolScope,
      options: ClientToolLifecycleOptions<Context, Outcome>,
      completion: ClientToolCompletion | null,
    ) =>
      dispatchCurrentCompletion(lifecycle, scope, options, completion, settled),
  };
}

function mountToolScope<Context, Outcome>(
  lifecycle: ChatRunLifecycle,
  scope: ClientToolScope,
  latest: { current: ClientToolLifecycleOptions<Context, Outcome> },
  opened: { current: ClientToolScope | null },
  complete: (next: ClientToolCompletion | null) => void,
) {
  const { session, threadId } = scope;
  if (!scope.enabled || session.aborted) return;
  scope.mounted = true;
  if (opened.current !== scope) {
    const resume = canResumeInScope(opened.current, scope);
    opened.current = scope;
    const completion = initializeScope(
      scope,
      latest.current,
      resume,
      lifecycle.deferredClientTools.get(threadId),
    );
    if (completion) complete(completion);
  }
  const unsubscribe = lifecycle.deferredClientTools.subscribe(
    threadId,
    (deferred) => {
      if (!scopeIsCurrent(scope)) return;
      const completion = initializeScope(scope, latest.current, true, deferred);
      if (!completion) return;
      // The view may already have loaded the call while the run was active.
      for (const id of deferred.callIds) scope.handled.delete(id);
      complete(completion);
    },
  );
  const abort = () => scope.batch?.abort();
  session.addEventListener('abort', abort);
  return () => {
    scope.mounted = false;
    unsubscribe();
    session.removeEventListener('abort', abort);
    abort();
  };
}

function beginClientToolRun<Context, Outcome>(
  lifecycle: ChatRunLifecycle,
  scope: ClientToolScope,
  options: ClientToolLifecycleOptions<Context, Outcome>,
  takesOver: boolean,
  complete: (next: ClientToolCompletion | null) => void,
) {
  if (!scopeIsCurrent(scope)) return;
  const { dispatch, messages } = options;
  if (!dispatch) return;
  scope.batch?.abort();
  lifecycle.deferredClientTools.delete(scope.threadId);
  complete(null);
  for (const { id } of registeredCalls(messages, dispatch))
    scope.handled.add(id);
  if (takesOver) {
    for (const { id } of registeredCalls(
      latestToolMessages(messages),
      dispatch,
    ))
      scope.handled.delete(id);
  }
  dispatch.onBeginRun?.(takesOver);
}

function finishClientToolRun<Context, Outcome>(
  lifecycle: ChatRunLifecycle,
  scope: ClientToolScope,
  options: ClientToolLifecycleOptions<Context, Outcome>,
  { failed, reason }: { failed: boolean; reason?: ClientToolRunEndReason },
): (current: ClientToolCompletion | null) => ClientToolCompletion | null {
  if (!scopeIsCurrent(scope)) return (current) => current;
  reconsiderFollowedCalls(scope, options, reason === 'followed' && !failed);
  return (current) =>
    retainsReopenedCompletion(lifecycle, scope, current, reason)
      ? current
      : { scope, failed };
}

function dispatchCurrentCompletion<Context, Outcome>(
  lifecycle: ChatRunLifecycle,
  scope: ClientToolScope,
  options: ClientToolLifecycleOptions<Context, Outcome>,
  completion: ClientToolCompletion | null,
  settled: { current: ClientToolCompletion | null },
) {
  const { messages, threadId, isStreaming, isCheckingForRun } = options;
  if (
    !scopeIsCurrent(scope) ||
    completion?.scope !== scope ||
    settled.current === completion
  )
    return;
  if (
    runStillActive(
      lifecycle,
      threadId,
      isStreaming,
      completion.reopened && isCheckingForRun,
    )
  )
    return;
  if (!completion.failed && hasPendingToolApproval(messages)) return;
  settleCompletion(lifecycle, options, completion, settled);
}

function runStillActive(
  lifecycle: ChatRunLifecycle,
  threadId: string,
  streaming: boolean,
  checking: boolean | undefined,
): boolean {
  return (
    streaming || Boolean(checking) || lifecycle.isThreadRunActive(threadId)
  );
}
