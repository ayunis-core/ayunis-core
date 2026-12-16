import {
  createContext,
  useContext,
  useMemo,
  useSyncExternalStore,
} from 'react';
import { datasetStore, type DataResult, type DatasetStore } from './store';

export const DatasetStoreContext = createContext<DatasetStore>(datasetStore);

/** Reads a dataset bound to the artifact by name. */
export function useData(name: string): DataResult {
  const store = useContext(DatasetStoreContext);
  const snapshot = useSyncExternalStore(store.subscribe, store.getSnapshot);
  return useMemo(() => snapshot.get(name), [snapshot, name]);
}
