import {
  createNamedStore,
  scopeNamedStore,
  type NamedSnapshot,
  type NamedStore,
} from '../named-store';
import type { SandboxImage } from '../protocol';

export type ImageStatus = 'loading' | 'ready' | 'unavailable';

/** What `SlideImage` shows: the image as a `data:` URL once it is ready. */
export interface ImageResult {
  readonly status: ImageStatus;
  readonly src: string | null;
}

export type ImageSnapshot = NamedSnapshot<ImageResult>;

export type ImageStore = NamedStore<ImageResult, SandboxImage>;

const LOADING: ImageSnapshot = {
  loaded: false,
  get: () => ({ status: 'loading', src: null }),
};

const UNAVAILABLE: ImageResult = { status: 'unavailable', src: null };

export function createImageStore(): ImageStore {
  return createNamedStore({
    loading: LOADING,
    unavailable: () => UNAVAILABLE,
    entries: (images: readonly SandboxImage[]) =>
      images.map(({ name, src }): [string, ImageResult] => [
        name,
        src === null ? UNAVAILABLE : { status: 'ready', src },
      ]),
  });
}

/** Each slide of a deck names the images it showed none for. */
export function scopeImageStore(store: ImageStore): ImageStore {
  return scopeNamedStore(store, LOADING);
}

/** The sandbox's one image store: the runtime fills it, `SlideImage` reads it. */
export const imageStore = createImageStore();
