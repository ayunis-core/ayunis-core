import { useState } from "react";

export type PaneView =
  | { readonly kind: "new"; readonly revision: number }
  | { readonly kind: "history" }
  | { readonly kind: "thread"; readonly threadId: string };

export function createPaneNavigation(selectView: (view: PaneView) => void) {
  let current: PaneView = { kind: "new", revision: 0 };
  let nextRevision = 0;
  const select = (view: PaneView) => {
    current = view;
    selectView(view);
  };
  const openThread = (threadId: string) => select({ kind: "thread", threadId });
  return {
    newChat: () => select({ kind: "new", revision: ++nextRevision }),
    showHistory: () => select({ kind: "history" }),
    openThread,
    openPreparedThread(revision: number, threadId: string) {
      if (current.kind === "new" && current.revision === revision) {
        openThread(threadId);
      }
    },
  };
}

export function usePaneNavigation() {
  const [view, setView] = useState<PaneView>({ kind: "new", revision: 0 });
  const [navigation] = useState(() => createPaneNavigation(setView));
  return { view, navigation };
}
