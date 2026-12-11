import type { GetThreadResponseDto } from '@ayunis/api-client/schemas';
import type { OpenPanel } from '@openpanel/web';
import {
  threadInteractionContext,
  type ThreadTurn,
  type WorkspaceMemberCount,
} from './catalogue';
import { trackOpenPanelEvent } from './client';
import { contextUseCounts, successfulToolKinds } from './context-use';
import type { SurfaceTools, ToolUsageKind } from './tool-usage';

type Thread = GetThreadResponseDto;
type Message = Thread['messages'][number];

/** Runs this tab reported as delivered, by the first message of their stream. */
const deliveredRunIds = new Set<string>();

export interface RunFunnelOptions {
  /** Attaching to a run in progress, which another send already started. */
  readonly isAttach: boolean;
  readonly voiceInput: boolean;
  readonly getThread: () => (Thread & WorkspaceMemberCount) | undefined;
  /** Classifies the run's tool calls; see `getToolUsageKind`. */
  readonly surfaceTools: SurfaceTools;
}

/**
 * Tracks one run stream for the OpenPanel run funnel. A run's stream starts
 * with the message it was started with, which identifies the run when it is
 * streamed again after a reattach.
 */
export function createRunFunnelTracker(
  client: OpenPanel | null,
  { isAttach, voiceInput, getThread, surfaceTools }: RunFunnelOptions,
) {
  const messages = new Map<string, Message>();
  let run: { id: string; threadTurn: ThreadTurn } | null = null;
  let hasEnded = false;

  return {
    observeMessage(message: Message): void {
      messages.set(message.id, message);
      if (run) return;
      run = { id: message.id, threadTurn: threadTurnOf(getThread(), message) };
      if (isAttach || message.role !== 'user') return;
      trackOpenPanelEvent(client, 'run_started', {
        ...threadInteractionContext(getThread()),
        thread_turn: run.threadTurn,
        voice_input: voiceInput,
      });
    },
    /** The server's closing session event, sent only once the run is over. */
    observeRunEnd(): void {
      hasEnded = true;
    },
    /** Call once the stream closed without an error or an abort. */
    trackDelivered(): void {
      if (!hasEnded || !run || deliveredRunIds.has(run.id)) return;
      deliveredRunIds.add(run.id);
      const kinds = successfulToolKinds(messages.values(), surfaceTools);
      trackOpenPanelEvent(client, 'ai_output_delivered', {
        ...threadInteractionContext(getThread()),
        thread_turn: run.threadTurn,
        ...toolUsage(new Set(kinds)),
        ...contextUseCounts(kinds),
      });
    },
  };
}

function threadTurnOf(
  thread: Thread | undefined,
  runMessage: Message,
): ThreadTurn {
  const saved = thread?.messages ?? [];
  const index = saved.findIndex((message) => message.id === runMessage.id);
  const earlierMessages = index === -1 ? saved.length : index;
  return earlierMessages === 0 ? 'first' : 'follow_up';
}

function toolUsage(kinds: ReadonlySet<ToolUsageKind>) {
  return {
    used_knowledge_base: kinds.has('knowledge_base'),
    used_source: kinds.has('source'),
    used_internet_search: kinds.has('internet_search'),
    used_skill: kinds.has('skill'),
    used_integration: kinds.has('integration'),
    created_artifact: kinds.has('artifact'),
  };
}
