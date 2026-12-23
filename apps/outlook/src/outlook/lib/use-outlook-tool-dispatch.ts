import { useRef, useState, type Dispatch, type SetStateAction } from 'react';
import {
  chatItemKey,
  currentOutlookItemKey,
  currentOutlookReplySourceKey,
  isAwaitingResultTool,
  isOutlookDraftTool,
  isOutlookTool,
  rememberChatItem,
  rememberOutlookDraftSource,
  startedChatItemKey,
  waitsForUser,
  type OutlookToolDependencies,
  type OutlookToolOutcome,
} from '@/features/outlook-tools';
import type { ClientToolDispatch } from '@ayunis/chat/runs';
import type { ClientToolCall, ClientToolExecutor } from '@ayunis/chat/surface';
import { outlookClientTools } from '@/outlook/model/outlook-client-tools';

export type CallItemKeys = Record<string, string | null>;

type ExecuteRegistered = (
  executeTool: ClientToolExecutor<OutlookToolDependencies, OutlookToolOutcome>,
  call: ClientToolCall,
  options: { signal: AbortSignal; expectedItemKey: string | null },
) => Promise<OutlookToolOutcome>;

interface RunOrigin {
  itemKey: string | null;
  observingFromReply: boolean;
}

function isItemKey(value: unknown): value is string | null {
  return typeof value === 'string' || value === null;
}

/**
 * The mail a run is about: the one open when the user sent its message,
 * which the pane attaches to every message. A new chat's first run keeps it
 * even if the user moved on while the chat was being created. A message sent
 * with no mail open is about none: null is kept, so the run refuses to act
 * on a mail opened since.
 */
function itemKeyForRun(threadId: string, messageContext: unknown) {
  const itemKey = isItemKey(messageContext)
    ? messageContext
    : currentOutlookItemKey();
  rememberChatItem(threadId, itemKey);
  return itemKey;
}

function runOriginOnOpen(threadId: string): {
  origin: RunOrigin;
  resume: boolean;
} {
  const chatItem = chatItemKey(threadId);
  const startedOn = startedChatItemKey(threadId);
  const itemKey = startedOn === undefined ? currentOutlookItemKey() : startedOn;
  return {
    origin: {
      itemKey,
      observingFromReply:
        itemKey !== null && itemKey === currentOutlookReplySourceKey(),
    },
    // Reopening can continue a read on the same mail. Earlier writes stay handled.
    resume: Boolean(chatItem) && chatItem === currentOutlookItemKey(),
  };
}

function noteCallItems(
  threadId: string,
  itemKey: string | null,
  calls: readonly ClientToolCall[],
  setCallItemKeys: Dispatch<SetStateAction<CallItemKeys>>,
): void {
  const latestDraft = calls
    .filter(({ name }) => isOutlookTool(name) && isOutlookDraftTool(name))
    .at(-1);
  if (latestDraft) {
    rememberOutlookDraftSource(threadId, latestDraft.id, itemKey);
  }
  setCallItemKeys((current) => ({
    ...current,
    ...Object.fromEntries(calls.map(({ id }) => [id, itemKey])),
  }));
}

// A separate reply pane can observe the original run without executing it.
function canDispatchFrom({ itemKey, observingFromReply }: RunOrigin): boolean {
  return !observingFromReply || itemKey !== currentOutlookReplySourceKey();
}

export function useOutlookToolDispatch(
  threadId: string,
  executeRegistered: ExecuteRegistered,
) {
  // The mail the run started on; the tools refuse to act on another. A run
  // this view did not start, such as one reattached after a reload, belongs
  // to the mail the chat's runs started on in any pane of the device, or
  // else to the mail the chat was opened next to.
  const runOrigin = useRef<RunOrigin>({
    itemKey: null,
    observingFromReply: false,
  });
  // The mail each call was made for. A draft from read mode can only be
  // inserted into a reply to that mail.
  const [callItemKeys, setCallItemKeys] = useState<CallItemKeys>({});
  const dispatch: ClientToolDispatch<
    OutlookToolDependencies,
    OutlookToolOutcome
  > = {
    registry: outlookClientTools,
    expectsResult: ({ name }) => isAwaitingResultTool(name),
    resumeOnOpen() {
      const { origin, resume } = runOriginOnOpen(threadId);
      runOrigin.current = origin;
      return resume;
    },
    onBeginRun(messageContext) {
      runOrigin.current = {
        itemKey: itemKeyForRun(threadId, messageContext),
        observingFromReply: false,
      };
    },
    canDispatch: () => canDispatchFrom(runOrigin.current),
    shouldExecute: ({ name }) =>
      isOutlookTool(name) && !waitsForUser(name, runOrigin.current.itemKey),
    onCalls(calls) {
      noteCallItems(
        threadId,
        runOrigin.current.itemKey,
        calls,
        setCallItemKeys,
      );
    },
    async invoke(executor, call, signal) {
      const outcome = await executeRegistered(executor, call, {
        signal,
        expectedItemKey: runOrigin.current.itemKey,
      });
      return outcome.status === 'result' ? outcome.result : undefined;
    },
  };
  return { dispatch, callItemKeys };
}
