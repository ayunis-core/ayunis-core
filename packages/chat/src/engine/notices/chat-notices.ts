/**
 * Something the user should hear about that no view may be open for, e.g.
 * an upload that failed after the user left its chat. `key` is a translation
 * key in the chat's `chat` or `common` namespace.
 */
export interface ChatNotice {
  readonly level: 'error';
  readonly ns: 'chat' | 'common';
  readonly key: string;
}

/**
 * The session's notices. The engine raises them; the host's notice outlet
 * shows them. A notice raised while no outlet listens is dropped.
 */
export function createChatNotices() {
  const listeners = new Set<(notice: ChatNotice) => void>();
  return {
    raise(this: void, notice: ChatNotice) {
      listeners.forEach((listener) => listener(notice));
    },
    subscribe(this: void, listener: (notice: ChatNotice) => void) {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    },
  };
}

export type ChatNotices = ReturnType<typeof createChatNotices>;
