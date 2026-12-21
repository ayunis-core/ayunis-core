import {
  createContext,
  useContext,
  useMemo,
  useSyncExternalStore,
} from 'react';
import { imageStore, type ImageResult, type ImageStore } from './store';

export const ImageStoreContext = createContext<ImageStore>(imageStore);

/** Reads an image bound to the deck by name. */
export function useImage(name: string): ImageResult {
  const store = useContext(ImageStoreContext);
  const snapshot = useSyncExternalStore(store.subscribe, store.getSnapshot);
  return useMemo(() => snapshot.get(name), [snapshot, name]);
}
