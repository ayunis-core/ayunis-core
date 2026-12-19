import type { DatasetCell, SandboxDataset } from '../protocol';

export type DataStatus = 'loading' | 'ready' | 'unavailable';

/** A row keyed by column name. */
export type DataRow = Record<string, DatasetCell>;

/**
 * What `useData(name)` returns. `columns` and `rows` are empty until the
 * status is `ready`, so code that maps over them never crashes.
 */
export interface DataResult {
  readonly status: DataStatus;
  readonly columns: string[];
  readonly rows: DataRow[];
}

export interface DatasetSnapshot {
  /** Whether the app has delivered the datasets of the shown version. */
  readonly loaded: boolean;
  get(name: string): DataResult;
}

export interface DatasetStore {
  readonly subscribe: (listener: () => void) => () => void;
  readonly getSnapshot: () => DatasetSnapshot;
  /** Replaces all datasets; names not listed become unavailable. */
  readonly receive: (datasets: readonly SandboxDataset[]) => void;
  /** The names read since the data arrived that it holds no rows for. */
  readonly unavailableReads: () => string[];
}

function emptyResult(status: DataStatus): DataResult {
  return { status, columns: [], rows: [] };
}

function toResult(dataset: SandboxDataset): DataResult {
  const { columns, rows } = dataset;
  if (dataset.status !== 'available' || !columns || !rows) {
    return emptyResult('unavailable');
  }
  return {
    status: 'ready',
    columns: [...columns],
    rows: rows.map((row) =>
      Object.fromEntries(columns.map((column, i) => [column, row[i] ?? null])),
    ),
  };
}

const LOADING: DatasetSnapshot = {
  loaded: false,
  get: () => emptyResult('loading'),
};

function loadedSnapshot(
  datasets: readonly SandboxDataset[],
  onUnavailable: (name: string) => void,
): DatasetSnapshot {
  const byName = new Map(datasets.map((d) => [d.name, toResult(d)]));
  return {
    loaded: true,
    get: (name) => {
      const result = byName.get(name) ?? emptyResult('unavailable');
      if (result.status === 'unavailable') onUnavailable(name);
      return result;
    },
  };
}

export function createDatasetStore(): DatasetStore {
  let snapshot = LOADING;
  const listeners = new Set<() => void>();
  const unavailable = new Set<string>();
  return {
    subscribe: (listener) => {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    getSnapshot: () => snapshot,
    receive: (datasets) => {
      unavailable.clear();
      snapshot = loadedSnapshot(datasets, (name) => unavailable.add(name));
      listeners.forEach((listener) => listener());
    },
    unavailableReads: () => [...unavailable],
  };
}

/**
 * A view of `store` that keeps its own record of unavailable reads, so each
 * slide of a deck can name the datasets it read without rows.
 */
export function scopeDatasetStore(store: DatasetStore): DatasetStore {
  const unavailable = new Set<string>();
  let source: DatasetSnapshot | undefined;
  let scoped: DatasetSnapshot = LOADING;
  const getSnapshot = () => {
    const current = store.getSnapshot();
    if (current !== source) {
      source = current;
      unavailable.clear();
      scoped = {
        loaded: current.loaded,
        get: (name) => {
          const result = current.get(name);
          if (result.status === 'unavailable') unavailable.add(name);
          return result;
        },
      };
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

/** The sandbox's one store: the runtime fills it, `useData` reads it. */
export const datasetStore = createDatasetStore();
