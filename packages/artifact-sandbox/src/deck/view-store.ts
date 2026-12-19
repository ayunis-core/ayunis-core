import { parseDeckView } from '../content';
import type { ParentChannel } from '../messages';
import { SandboxMessageType, type DeckViewState } from '../protocol';

export interface DeckViewStore {
  readonly subscribe: (listener: () => void) => () => void;
  readonly getSnapshot: () => DeckViewState;
}

/**
 * Follows the `deck-view` messages from the app, starting from the state in
 * the data island. It listens before the slides load, so the app's answer to
 * an early request isn't lost.
 */
export function listenForDeckView(
  channel: Pick<ParentChannel, 'appOrigin'>,
  initial: DeckViewState,
): DeckViewStore {
  let state = initial;
  const listeners = new Set<() => void>();
  window.addEventListener('message', (event: MessageEvent<unknown>) => {
    if (event.origin !== channel.appOrigin) return;
    const data = event.data as { type?: unknown } | null;
    if (data?.type !== SandboxMessageType.DeckView) return;
    const next = parseDeckView(data);
    if (
      !next ||
      (next.slideId === state.slideId && next.presenting === state.presenting)
    ) {
      return;
    }
    state = next;
    for (const listener of listeners) listener();
  });
  return {
    subscribe: (listener) => {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    getSnapshot: () => state,
  };
}
