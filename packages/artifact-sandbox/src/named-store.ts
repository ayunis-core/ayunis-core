/** What a store hands out for a name; an `unavailable` result is recorded. */
export interface NamedResult {
  readonly status: string;
}

export interface NamedSnapshot<R extends NamedResult> {
  /** Whether the app has delivered what the store holds. */
  readonly loaded: boolean;
  get(name: string): R;
}

/**
 * Something the app delivers by message and the code reads by name, such as
 * a version's datasets or a deck's images.
 */
export interface NamedStore<R extends NamedResult, T> {
  readonly subscribe: (listener: () => void) => () => void;
  readonly getSnapshot: () => NamedSnapshot<R>;
  /** Replaces everything; names not listed become unavailable. */
  readonly receive: (items: readonly T[]) => void;
  /** The names read since the delivery that came back unavailable. */
  readonly unavailableReads: () => string[];
}

/** Records a name whenever a snapshot hands out an unavailable result for it. */
function recording<R extends NamedResult>(
  snapshot: NamedSnapshot<R>,
  onUnavailable: (name: string) => void,
): NamedSnapshot<R> {
  return {
    loaded: snapshot.loaded,
    get: (name) => {
      const result = snapshot.get(name);
      if (result.status === 'unavailable') onUnavailable(name);
      return result;
    },
  };
}

export function createNamedStore<R extends NamedResult, T>({
  loading,
  unavailable,
  entries,
}: {
  readonly loading: NamedSnapshot<R>;
  readonly unavailable: () => R;
  readonly entries: (items: readonly T[]) => [string, R][];
}): NamedStore<R, T> {
  let snapshot = loading;
  const listeners = new Set<() => void>();
  const unavailableNames = new Set<string>();
  return {
    subscribe: (listener) => {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    getSnapshot: () => snapshot,
    receive: (items) => {
      unavailableNames.clear();
      const byName = new Map(entries(items));
      snapshot = recording(
        { loaded: true, get: (name) => byName.get(name) ?? unavailable() },
        (name) => unavailableNames.add(name),
      );
      listeners.forEach((listener) => listener());
    },
    unavailableReads: () => [...unavailableNames],
  };
}

/**
 * A view of `store` that keeps its own record of unavailable reads, so each
 * slide of a deck can name what it read and didn't get.
 */
export function scopeNamedStore<R extends NamedResult, T>(
  store: NamedStore<R, T>,
  loading: NamedSnapshot<R>,
): NamedStore<R, T> {
  const unavailable = new Set<string>();
  let source: NamedSnapshot<R> | undefined;
  let scoped = loading;
  const getSnapshot = () => {
    const current = store.getSnapshot();
    if (current !== source) {
      source = current;
      unavailable.clear();
      scoped = recording(current, (name) => unavailable.add(name));
    }
    return scoped;
  };
  return {
    subscribe: store.subscribe,
    getSnapshot,
    receive: store.receive,
    unavailableReads: () => [...unavailable],
  };
}
