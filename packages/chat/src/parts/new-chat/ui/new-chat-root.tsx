import {
  useCallback,
  useLayoutEffect,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import {
  ThreadProvider,
  useThread,
  type ChatCreatedThread,
} from '#/engine/index.ts';
import {
  NewChatLinkContext,
  type NewChatComposerHandle,
  type NewChatSelection,
} from '#/parts/composer/index.ts';
import {
  NewChatScopeContext,
  type NewChatLayout,
  type NewChatPhase,
} from '#/parts/new-chat/model/new-chat-scope.ts';
import {
  useCreatedThreadReport,
  type CreatedThreadReport,
} from '#/parts/new-chat/model/use-created-thread-report.ts';

/** --new-chat-settle-duration plus --new-chat-disclaimer-fade-duration, plus a frame. */
const NEW_CHAT_SETTLE_MS = 1450 + 900 + 80;

const NO_SELECTION: NewChatSelection = {
  model: null,
  isAnonymous: false,
  canStart: false,
};

export interface NewChatRootProps {
  readonly layout: NewChatLayout;
  /**
   * The first send created the chat; the host opens it. In the `page`
   * layout this waits until the new chat has settled, in `narrow` it doesn't.
   * A stopped start or an ended session reports nothing.
   */
  readonly onThreadCreated?: (created: ChatCreatedThread) => void;
  /** Keeps the unsent message under this key. */
  readonly draftKey?: string;
  /** Captured when the user sends; the run's client tools receive it. */
  readonly messageContext?: () => unknown;
  readonly children?: ReactNode;
}

/**
 * A chat that doesn't exist yet: the thread scope without an ID. From the
 * first send it settles: the backdrop leaves and the composer moves down,
 * until the created chat replaces it.
 */
export function Root({
  layout,
  onThreadCreated,
  draftKey,
  messageContext,
  children,
}: NewChatRootProps) {
  const report = useCreatedThreadReport(
    layout === 'page' ? NEW_CHAT_SETTLE_MS : 0,
    onThreadCreated,
  );
  return (
    <ThreadProvider
      threadId={null}
      draftKey={draftKey}
      messageContext={messageContext}
      onThreadCreated={report.created}
    >
      <NewChatScope layout={layout} report={report}>
        {children}
      </NewChatScope>
    </ThreadProvider>
  );
}

/** Settling from the start until the chat replaced the view; a stopped start reports nothing. */
function useSettling(report: CreatedThreadReport) {
  const thread = useThread();
  const settling = thread.kind === 'new' && thread.status !== 'idle';
  const { begin, cancel } = report;
  useLayoutEffect(() => {
    if (settling) begin();
    else cancel();
  }, [settling, begin, cancel]);
  return settling;
}

/** Once a start began, the backdrop does not come back. */
function useBackdropPhase(settling: boolean) {
  const [phase, setPhase] = useState<NewChatPhase>('idle');
  const hide = useCallback(() => setPhase('hidden'), []);
  if (settling && phase === 'idle') setPhase('exiting');
  return { phase, hide };
}

function NewChatScope({
  layout,
  report,
  children,
}: Readonly<{
  layout: NewChatLayout;
  report: CreatedThreadReport;
  children: ReactNode;
}>) {
  const settling = useSettling(report);
  const backdrop = useBackdropPhase(settling);
  const [selection, setSelection] = useState(NO_SELECTION);
  const composer = useRef<NewChatComposerHandle>(null);
  const [link] = useState(() => ({
    composer,
    onSelectionChange: setSelection,
  }));
  return (
    <NewChatLinkContext.Provider value={link}>
      <NewChatScopeContext.Provider
        value={{ layout, settling, selection, composer, backdrop }}
      >
        {children}
      </NewChatScopeContext.Provider>
    </NewChatLinkContext.Provider>
  );
}
