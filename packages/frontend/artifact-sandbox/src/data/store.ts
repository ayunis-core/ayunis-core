import {
  createNamedStore,
  scopeNamedStore,
  type NamedSnapshot,
  type NamedStore,
} from '../named-store';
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

export type DatasetSnapshot = NamedSnapshot<DataResult>;

export type DatasetStore = NamedStore<DataResult, SandboxDataset>;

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

export function createDatasetStore(): DatasetStore {
  return createNamedStore({
    loading: LOADING,
    unavailable: () => emptyResult('unavailable'),
    entries: (datasets: readonly SandboxDataset[]) =>
      datasets.map((dataset): [string, DataResult] => [
        dataset.name,
        toResult(dataset),
      ]),
  });
}

/** Each slide of a deck names the datasets it read without rows. */
export function scopeDatasetStore(store: DatasetStore): DatasetStore {
  return scopeNamedStore(store, LOADING);
}

/** The sandbox's one store: the runtime fills it, `useData` reads it. */
export const datasetStore = createDatasetStore();
