import { useState } from 'react';
import type { ChatRuntime } from '@ayunis/chat/engine';

export type ChatPaneView =
  | { readonly kind: 'new'; readonly revision: number }
  | { readonly kind: 'history' }
  | { readonly kind: 'thread'; readonly threadId: string };

/** The pane keeps one new chat's draft under this key. */
export const NEW_CHAT_DRAFT_KEY = 'new';

const START: ChatPaneView = { kind: 'new', revision: 0 };

function createNavigation(
  runtime: ChatRuntime,
  setView: (view: ChatPaneView) => void,
) {
  let view = START;
  let revision = 0;
  const select = (next: ChatPaneView) => {
    view = next;
    setView(next);
  };
  // Leaving the new chat stops creating it; a created chat keeps its run.
  const stopStart = () => {
    if (view.kind === 'new') runtime.newThreads.stopCreating();
  };
  return {
    current: () => view,
    openThread: (threadId: string) => select({ kind: 'thread', threadId }),
    /** Shows the new chat with its draft, without stopping its start. */
    backToStart: () => select({ kind: 'new', revision: ++revision }),
    /** Stops a start and shows an empty new chat. */
    newChat: () => {
      stopStart();
      runtime.drafts.write(NEW_CHAT_DRAFT_KEY, '');
      select({ kind: 'new', revision: ++revision });
    },
    showHistory: () => {
      stopStart();
      select({ kind: 'history' });
    },
  };
}

export type ChatPaneNavigation = ReturnType<typeof createNavigation>;

/**
 * Which of the pane's screens shows: the new chat, a chat or the history.
 * Its actions read the current view, so a late report (a created chat, a
 * deleted one) never acts on a view the user already left.
 */
export function useChatPaneNavigation(runtime: ChatRuntime) {
  const [view, setView] = useState(START);
  const [navigation] = useState(() => createNavigation(runtime, setView));
  return { view, navigation };
}
