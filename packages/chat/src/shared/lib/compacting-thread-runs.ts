/** The threads whose run is compacting the chat's history right now. */
export function createCompactingThreadRuns() {
  const listeners = new Set<() => void>();
  let compactingThreadIds: ReadonlySet<string> = new Set();

  function update(next: ReadonlySet<string>): void {
    compactingThreadIds = next;
    listeners.forEach((listener) => listener());
  }

  return {
    setThreadCompacting(threadId: string, compacting: boolean): void {
      if (compactingThreadIds.has(threadId) === compacting) return;
      const next = new Set(compactingThreadIds);
      if (compacting) next.add(threadId);
      else next.delete(threadId);
      update(next);
    },
    // A stable snapshot for useSyncExternalStore.
    getCompactingThreadIds: () => compactingThreadIds,
    subscribeToCompactingThreads(this: void, listener: () => void) {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    clearCompactingThreads(): void {
      if (compactingThreadIds.size > 0) update(new Set());
    },
  };
}
