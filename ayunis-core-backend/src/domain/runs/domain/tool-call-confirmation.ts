import { ToolResultMessageContent } from 'src/domain/messages/domain/message-contents/tool-result.message-content.entity';
import { ToolUseMessageContent } from 'src/domain/messages/domain/message-contents/tool-use.message-content.entity';
import { ToolCallDecision } from 'src/domain/messages/domain/value-objects/tool-call-decision.object';
import {
  RunToolDecisionsInput,
  RunToolResultInput,
  type RunInput,
} from 'src/domain/runs/domain/run-input.entity';
import { RunInvalidInputError } from 'src/domain/runs/domain/runs.errors';
import type { Thread } from 'src/domain/threads/domain/thread.entity';
import { canBeAlwaysAllowed } from 'src/domain/tools/domain/tool-approval';

const REJECTED_TOOL_RESULT = 'The user rejected this tool call.';
const NOT_RUN_TOOL_RESULT =
  'This tool call was not run because the user sent a new message instead.';

/**
 * The calls of the thread's last turn that were held for the user's
 * confirmation. They are all unanswered: a turn's results follow it.
 */
export function callsAwaitingConfirmation(
  thread: Thread,
): ToolUseMessageContent[] {
  return (thread.getLastMessage()?.content ?? []).filter(
    (content): content is ToolUseMessageContent =>
      content instanceof ToolUseMessageContent && content.requiresConfirmation,
  );
}

/**
 * Calls awaiting confirmation are answered only by exactly one decision
 * each; a client tool result must not run them unconfirmed.
 */
export function assertAnswersHeldCalls(thread: Thread, input: RunInput): void {
  const awaiting = callsAwaitingConfirmation(thread);
  if (input instanceof RunToolDecisionsInput) {
    assertDecisionsComplete(awaiting, input);
  } else if (input instanceof RunToolResultInput && awaiting.length > 0) {
    throw new RunInvalidInputError(
      'Tool calls awaiting confirmation need a decision',
      { toolCallIds: awaiting.map((call) => call.id) },
    );
  }
}

/** The held calls whose tool the user confirmed for good. */
export function callsToAlwaysAllow(
  thread: Thread,
  input: RunToolDecisionsInput,
): ToolUseMessageContent[] {
  const awaiting = callsAwaitingConfirmation(thread);
  return input.decisions
    .filter(({ approved, alwaysAllow }) => approved && alwaysAllow)
    .flatMap(
      ({ toolCallId }) => awaiting.find((call) => call.id === toolCallId) ?? [],
    );
}

export function rejectedCallResult(
  call: ToolUseMessageContent,
): ToolResultMessageContent {
  return new ToolResultMessageContent(
    call.id,
    call.name,
    REJECTED_TOOL_RESULT,
    ToolCallDecision.REJECTED,
    {},
  );
}

/**
 * Answers every call of a turn awaiting confirmation when the user sends a
 * new message instead of deciding. Nothing runs, so rolling these results
 * back after a failed run cannot repeat a side effect.
 */
export function rejectUndecidedCalls(
  thread: Thread,
): ToolResultMessageContent[] {
  if (callsAwaitingConfirmation(thread).length === 0) return [];
  return (thread.getLastMessage()?.content ?? [])
    .filter(
      (content): content is ToolUseMessageContent =>
        content instanceof ToolUseMessageContent,
    )
    .map((call) =>
      call.requiresConfirmation
        ? rejectedCallResult(call)
        : new ToolResultMessageContent(
            call.id,
            call.name,
            NOT_RUN_TOOL_RESULT,
            undefined,
            {},
          ),
    );
}

function assertDecisionsComplete(
  awaiting: readonly ToolUseMessageContent[],
  input: RunToolDecisionsInput,
): void {
  const awaitingById = new Map(awaiting.map((call) => [call.id, call]));
  const decided = new Set<string>();
  for (const { toolCallId, alwaysAllow } of input.decisions) {
    const call = awaitingById.get(toolCallId);
    if (!call) {
      throw new RunInvalidInputError('Tool call is not awaiting confirmation', {
        toolCallId,
      });
    }
    if (alwaysAllow && !canBeAlwaysAllowed(call.name)) {
      throw new RunInvalidInputError(
        'This tool call cannot be always allowed',
        {
          toolCallId,
        },
      );
    }
    if (decided.has(toolCallId)) {
      throw new RunInvalidInputError('Tool call was decided more than once', {
        toolCallId,
      });
    }
    decided.add(toolCallId);
  }
  const undecided = [...awaitingById.keys()].filter((id) => !decided.has(id));
  if (undecided.length > 0) {
    throw new RunInvalidInputError(
      'Every tool call awaiting confirmation needs a decision',
      { toolCallIds: undecided },
    );
  }
}
