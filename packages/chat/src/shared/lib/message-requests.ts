type MessageRequestHandler = (text: string) => boolean;

/**
 * Lets the host send a message through the open chat's composer, for an
 * action outside the chat such as a panel's "fix it". The open conversation
 * handles it like a typed message, so its run is followed like any other.
 */
export function createMessageRequests() {
  const handlers = new Map<string, MessageRequestHandler>();
  return {
    /** False when the chat isn't open or can't send right now. */
    requestMessage(this: void, threadId: string, text: string): boolean {
      return handlers.get(threadId)?.(text) ?? false;
    },
    subscribeToMessageRequests(
      this: void,
      threadId: string,
      handler: MessageRequestHandler,
    ): () => void {
      handlers.set(threadId, handler);
      return () => {
        if (handlers.get(threadId) === handler) handlers.delete(threadId);
      };
    },
  };
}
