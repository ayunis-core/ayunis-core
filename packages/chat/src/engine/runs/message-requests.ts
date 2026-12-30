type MessageRequestHandler = (text: string) => boolean;

/**
 * Sends a message through the open chat's composer, for an action outside it
 * such as a panel's "fix it" or a button in an answer. The open conversation
 * handles it like a typed message, so its run is followed like any other.
 */
export function createMessageRequests() {
  const handlers = new Map<string, MessageRequestHandler>();
  const listeners = new Set<() => void>();
  const notify = () => listeners.forEach((listener) => listener());
  return {
    /** False when the chat isn't open or can't send right now. */
    requestMessage(this: void, threadId: string, text: string): boolean {
      return handlers.get(threadId)?.(text) ?? false;
    },
    acceptsMessageRequests(this: void, threadId: string): boolean {
      return handlers.has(threadId);
    },
    /** The chat takes messages with it, for as long as it can send them. */
    handleMessageRequests(
      this: void,
      threadId: string,
      handler: MessageRequestHandler,
    ): () => void {
      handlers.set(threadId, handler);
      notify();
      return () => {
        if (handlers.get(threadId) !== handler) return;
        handlers.delete(threadId);
        notify();
      };
    },
    subscribeToMessageRequests(this: void, listener: () => void): () => void {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
  };
}
