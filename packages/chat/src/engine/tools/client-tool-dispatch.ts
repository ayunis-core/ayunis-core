import {
  answeredToolCallIds,
  hasPendingToolApproval,
  latestToolMessages,
  listClientToolCalls,
  type ClientToolMessage,
} from './client-tool-messages';
import type {
  ClientToolCall,
  ClientToolExecution,
  ClientToolExecutor,
} from '#/engine/tools/client-tool-call.ts';
import type { RunMessagePayload } from '#/engine/runs/run-endpoints.ts';

/** What a client tool posts: its text result and any images for the model. */
export type ClientToolResult = NonNullable<RunMessagePayload['toolResult']> & {
  readonly images?: readonly File[];
};

/**
 * An executor's result for the model. The images go to the model with the
 * text for the continuing run only; the thread stores only the text.
 */
export type ClientToolOutput =
  string | { readonly result: string; readonly images: readonly File[] };

export interface ClientToolDispatch<
  Context,
  Outcome,
  Registration extends ClientToolExecution<Context, Outcome> =
    ClientToolExecution<Context, Outcome>,
> {
  readonly registry: ReadonlyMap<string, Registration>;
  readonly invoke: (
    execute: ClientToolExecutor<Context, Outcome>,
    call: ClientToolCall,
    signal: AbortSignal,
  ) => Promise<ClientToolOutput | undefined>;
  /** A changed context cancels outstanding work, even on the same thread. */
  readonly contextKey?: unknown;
  /** The default is a tool whose result continues the run. */
  readonly expectsResult?: (call: ClientToolCall) => boolean;
  /** A surface may restrict automatic execution, for example for explicit UI actions. */
  readonly shouldExecute?: (call: ClientToolCall) => boolean;
  /** Called when the view opens. Return true to resume an unanswered read. */
  readonly resumeOnOpen?: () => boolean;
  /** Receives the host's context of the message that begins the run. */
  readonly onBeginRun?: (messageContext: unknown) => void;
  /** Called before evaluating a batch, for surface-specific context checks. */
  readonly canDispatch?: () => boolean;
  readonly onCalls?: (calls: readonly ClientToolCall[]) => void;
}

export function registeredCalls<Context, Outcome>(
  messages: readonly ClientToolMessage[],
  dispatch: ClientToolDispatch<Context, Outcome>,
) {
  return listClientToolCalls(messages).filter(({ name }) =>
    Boolean(dispatch.registry.get(name)?.execute),
  );
}

export function expectsResult<Context, Outcome>(
  call: ClientToolCall,
  dispatch: ClientToolDispatch<Context, Outcome>,
): boolean {
  return dispatch.expectsResult?.(call) ?? true;
}

export function pendingClientToolResults<Context, Outcome>(
  messages: readonly ClientToolMessage[],
  dispatch: ClientToolDispatch<Context, Outcome>,
) {
  if (hasPendingToolApproval(messages)) return [];
  const answered = answeredToolCallIds(messages);
  return registeredCalls(latestToolMessages(messages), dispatch).filter(
    (call) => expectsResult(call, dispatch) && !answered.has(call.id),
  );
}

/** The current run protocol accepts one client result per continuation. */
export async function executeToolBatch<Context, Outcome>(
  calls: readonly ClientToolCall[],
  dispatch: ClientToolDispatch<Context, Outcome>,
  signal: AbortSignal,
): Promise<ClientToolResult | undefined> {
  let next: ClientToolResult | undefined;
  for (const call of calls) {
    if (signal.aborted) return;
    const execute = dispatch.registry.get(call.name)?.execute;
    const sendsResult = expectsResult(call, dispatch);
    if (
      !execute ||
      !canInvoke(call, dispatch, sendsResult && next !== undefined)
    )
      continue;
    const output = await dispatch.invoke(execute, call, signal);
    if (sendsResult && output !== undefined) {
      next =
        typeof output === 'string'
          ? { toolId: call.id, toolName: call.name, result: output }
          : { toolId: call.id, toolName: call.name, ...output };
    }
  }
  return next;
}

function canInvoke<Context, Outcome>(
  call: ClientToolCall,
  dispatch: ClientToolDispatch<Context, Outcome>,
  resultAlreadySelected: boolean,
): boolean {
  return !resultAlreadySelected && dispatch.shouldExecute?.(call) !== false;
}
