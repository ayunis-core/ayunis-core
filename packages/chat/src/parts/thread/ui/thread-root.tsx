import { useMemo, useState, type ReactNode } from 'react';
import { cn } from '@ayunis/ui/lib/cn';
import { useThread, type ThreadState } from '#/engine/index.ts';
import { ASK_USER_TOOL_NAME, AskUserCard } from '#/features/ask-user/index.ts';
import { SourceCitationDialog } from '#/features/citations/index.ts';
import { usePiiUnmask } from '#/features/pii-reveal/index.ts';
import { ChartDownloadedContext } from '#/shared/model/chart-downloaded.ts';
import type { ToolCards } from '#/shared/model/tool-card-types.ts';
import type { ToolCardRegistration } from '#/shared/model/tool-cards.ts';
import {
  PiiMaskProvider,
  SourceCitationProvider,
  type SourceCitation,
} from '#/shared/ui/markdown/index.ts';
import {
  TimelinePresentationContext,
  type TimelinePresentation,
} from '#/widgets/timeline/index.ts';
import {
  ThreadEventsContext,
  type ThreadEvents,
} from '#/parts/thread/model/thread-events.ts';
import {
  ThreadScrollContext,
  useThreadScrollState,
} from '#/parts/thread/model/thread-scroll.ts';
import { Status } from './message-parts';

/** Client tools by name; a registration with `render` shows its calls as a card. */
type ClientToolCards = ReadonlyMap<
  string,
  { readonly render?: ToolCardRegistration['render'] }
>;

export interface ThreadRootProps {
  readonly className?: string;
  readonly children?: ReactNode;
  /** Cards for tool calls by tool name; the chat adds its question card. */
  readonly toolCards?: ToolCards;
  readonly clientTools?: ClientToolCards;
  readonly events?: ThreadEvents;
}

// One element for every render: the timeline presentation is memoized on it.
const PENDING_ANSWER = <Status />;

function useTimeline(
  registered: ToolCards | undefined,
  clientTools: ClientToolCards | undefined,
  onCodeCopied: (() => void) | undefined,
): TimelinePresentation {
  return useMemo(() => {
    const toolCards = new Map<string, ToolCardRegistration>([
      [
        ASK_USER_TOOL_NAME,
        {
          render: AskUserCard,
          action: { labelKey: 'chat.timeline.actions.ask_user' },
        },
      ],
      ...(registered ?? []),
    ]);
    for (const [name, { render }] of clientTools ?? []) {
      if (render && !toolCards.has(name)) toolCards.set(name, { render });
    }
    return { toolCards, pendingIndicator: PENDING_ANSWER, onCodeCopied };
  }, [registered, clientTools, onCodeCopied]);
}

const NO_EVENTS: ThreadEvents = {};

/** Stays the same while the handlers do, so the messages' memoization holds. */
function useStableEvents({
  onOpenArtifact,
  onMessageCopied,
  onCodeCopied,
  onChartDownloaded,
  onNavigate,
  hrefFor,
}: ThreadEvents): ThreadEvents {
  return useMemo(
    () => ({
      onOpenArtifact,
      onMessageCopied,
      onCodeCopied,
      onChartDownloaded,
      onNavigate,
      hrefFor,
    }),
    [
      onOpenArtifact,
      onMessageCopied,
      onCodeCopied,
      onChartDownloaded,
      onNavigate,
      hrefFor,
    ],
  );
}

/**
 * The thread's frame. Below it, the parts read the thread of the
 * surrounding `ThreadProvider`: its masked values and their reveal, its
 * cited sources, its tool cards and how far the user scrolled.
 */
export function Root({
  className,
  children,
  toolCards,
  clientTools,
  events: givenEvents = NO_EVENTS,
}: ThreadRootProps) {
  const events = useStableEvents(givenEvents);
  const thread = useThread();
  const scroll = useThreadScrollState(thread, thread.threadId);
  const timeline = useTimeline(toolCards, clientTools, events.onCodeCopied);
  return (
    <ThreadEventsContext.Provider value={events}>
      <ThreadScrollContext.Provider value={scroll}>
        <TimelinePresentationContext.Provider value={timeline}>
          <ChartDownloadedContext.Provider value={events.onChartDownloaded}>
            <ThreadDisclosures thread={thread} events={events}>
              <div
                className={cn(
                  'content-scroll-region relative flex h-full min-h-0 min-w-0 flex-col overflow-hidden rounded-t-xl pb-2 sm:pb-4',
                  className,
                )}
                data-thread={thread.kind}
                data-streaming={thread.kind === 'thread' && thread.isStreaming}
              >
                {children}
              </div>
            </ThreadDisclosures>
          </ChartDownloadedContext.Provider>
        </TimelinePresentationContext.Provider>
      </ThreadScrollContext.Provider>
    </ThreadEventsContext.Provider>
  );
}

const NO_MASKS: Extract<ThreadState, { kind: 'thread' }>['piiMasks'] = [];

/** Reveals the thread's masked values and opens its cited sources. */
function ThreadDisclosures({
  thread,
  events,
  children,
}: Readonly<{
  thread: ThreadState;
  events: ThreadEvents;
  children: ReactNode;
}>) {
  const { threadId } = thread;
  const pii = usePiiUnmask(threadId ?? '');
  const [citation, setCitation] = useState<SourceCitation | null>(null);
  return (
    <PiiMaskProvider
      masks={thread.kind === 'thread' ? thread.piiMasks : NO_MASKS}
      onUnmaskRequest={threadId === null ? undefined : pii.onUnmaskRequest}
    >
      <SourceCitationProvider onCitationClick={setCitation}>
        {children}
      </SourceCitationProvider>
      {citation && threadId !== null && (
        <SourceCitationDialog
          threadId={threadId}
          selectedCitation={citation}
          events={events}
          onClose={() => setCitation(null)}
        />
      )}
      {pii.dialog}
    </PiiMaskProvider>
  );
}
