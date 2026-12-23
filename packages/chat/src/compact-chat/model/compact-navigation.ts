import { useEffect, useState } from 'react';

export type CompactChatView =
  | { readonly kind: 'new'; readonly revision: number }
  | { readonly kind: 'history' }
  | { readonly kind: 'thread'; readonly threadId: string };

export interface CompactChatNavigation {
  openThread(this: void, threadId: string): void;
  /** Shows the new chat without stopping its start or clearing its draft. */
  startNewChat(this: void): void;
  onThreadOpening(listener: (threadId: string) => void): () => void;
  onThreadOpened(listener: (threadId: string) => void): () => void;
}

function subscribe<T>(listeners: Set<T>, listener: T): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

/** The pane keeps one new chat's draft under this key. */
export const NEW_CHAT_DRAFT_KEY = 'new';

function createNavigation(
  initialView: CompactChatView,
  setView: (view: CompactChatView) => void,
) {
  let view = initialView;
  let revision = 0;
  const opening = new Set<(threadId: string) => void>();
  const opened = new Set<(threadId: string) => void>();
  const select = (next: CompactChatView) => {
    view = next;
    setView(next);
  };

  const navigation: CompactChatNavigation = {
    openThread(threadId) {
      opening.forEach((listener) => listener(threadId));
      select({ kind: 'thread', threadId });
    },
    startNewChat() {
      select({ kind: 'new', revision: ++revision });
    },
    onThreadOpening: (listener) => subscribe(opening, listener),
    onThreadOpened: (listener) => subscribe(opened, listener),
  };
  return {
    navigation,
    current: () => view,
    showHistory: () => select({ kind: 'history' }),
    didOpen: (threadId: string) =>
      opened.forEach((listener) => listener(threadId)),
  };
}

export function useCompactNavigation() {
  const [view, setView] = useState<CompactChatView>(() => ({
    kind: 'new',
    revision: 0,
  }));
  const [controller] = useState(() => createNavigation(view, setView));
  useEffect(() => {
    if (view.kind === 'thread' && controller.current() === view) {
      controller.didOpen(view.threadId);
    }
  }, [controller, view]);
  return { view, controller };
}
