import type { ImportedSourceResponseDto } from '@ayunis/api-client/schemas';

export type ImportedSources = readonly ImportedSourceResponseDto[];

/** The files each thread's run waits for before its next model call. */
export function createSourceImportThreadRuns() {
  const listeners = new Set<() => void>();
  let sourceImports: ReadonlyMap<string, ImportedSources> = new Map();

  function update(next: ReadonlyMap<string, ImportedSources>): void {
    sourceImports = next;
    listeners.forEach((listener) => listener());
  }

  return {
    setThreadSourceImport(threadId: string, sources?: ImportedSources): void {
      if (!sources && !sourceImports.has(threadId)) return;
      const next = new Map(sourceImports);
      if (sources) next.set(threadId, sources);
      else next.delete(threadId);
      update(next);
    },
    // A stable snapshot for useSyncExternalStore.
    getSourceImports: () => sourceImports,
    subscribeToSourceImports(this: void, listener: () => void) {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    clearSourceImports(): void {
      if (sourceImports.size > 0) update(new Map());
    },
  };
}
