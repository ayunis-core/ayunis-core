import {
  Component,
  type ComponentType,
  type CSSProperties,
  type ReactNode,
} from 'react';
import { scopeDatasetStore, type DatasetStore } from '../data/store';
import { DatasetStoreContext } from '../data/use-data';
import { scopeImageStore, type ImageStore } from '../images/store';
import { ImageStoreContext } from '../images/use-image';
import { describeError, type ParentChannel } from '../messages';
import { ReadySignal, type LoadState } from '../mount';
import { SLIDE_HEIGHT, SLIDE_WIDTH } from '../protocol';
import { AYUNIS_DESIGN, designVariables } from '../slides/design';
import { SLIDE_ERROR_TEST_ID } from './stages';

export type DeckSlide =
  | { readonly id: string; readonly component: ComponentType }
  | { readonly id: string; readonly error: string };

export type DeckChannel = Pick<ParentChannel, 'postError' | 'reportReady'>;

export interface SlideEntry {
  readonly slide: DeckSlide;
  /** Records the datasets this slide read without rows. */
  readonly store: DatasetStore;
  /** Records the images this slide showed none for. */
  readonly images: ImageStore;
  /** Loaded once both the datasets and the images arrived. */
  readonly data: LoadState;
  readonly onReady: () => void;
  readonly onError: (message: string) => void;
}

// `theme-core` restores the light theme values inside the stage, so kit
// components look the same on a slide whatever mode the app is in. The
// stage is scaled by `--slide-scale`, which its frame sets.
const STAGE_STYLE: CSSProperties = {
  ...designVariables(AYUNIS_DESIGN),
  position: 'absolute',
  left: 0,
  top: 0,
  width: SLIDE_WIDTH,
  height: SLIDE_HEIGHT,
  overflow: 'hidden',
  transform: 'scale(var(--slide-scale, 1))',
  transformOrigin: '0 0',
};

function SlideError({ message }: { readonly message: string }) {
  return (
    <pre className="ayunis-slide-error" data-testid={SLIDE_ERROR_TEST_ID}>
      {message}
    </pre>
  );
}

/** Keeps a slide's render error on that slide. */
class SlideBoundary extends Component<
  {
    readonly onError: (message: string) => void;
    readonly children?: ReactNode;
  },
  { readonly error: string | null }
> {
  state = { error: null };

  static getDerivedStateFromError(error: unknown) {
    return { error: describeError(error) };
  }

  componentDidCatch(error: unknown) {
    this.props.onError(describeError(error));
  }

  render() {
    const { error } = this.state;
    return error === null ? (
      this.props.children
    ) : (
      <SlideError message={error} />
    );
  }
}

function SlideContent({ entry }: { readonly entry: SlideEntry }) {
  const { slide, store, images, data, onReady, onError } = entry;
  if ('error' in slide) return <SlideError message={slide.error} />;
  const SlideComponent = slide.component;
  return (
    <DatasetStoreContext.Provider value={store}>
      <ImageStoreContext.Provider value={images}>
        <SlideBoundary onError={onError}>
          <ReadySignal store={data} onReady={onReady}>
            <SlideComponent />
          </ReadySignal>
        </SlideBoundary>
      </ImageStoreContext.Provider>
    </DatasetStoreContext.Provider>
  );
}

/**
 * A slide on its 1280 × 720 stage with its own error boundary. Each copy of
 * a slide (its thumbnail, say) reports ready and its errors under the
 * slide's ID.
 */
export function SlideStage({
  entry,
  testId,
}: {
  readonly entry: SlideEntry;
  readonly testId?: string;
}) {
  return (
    <div
      className="ayunis-slide-stage theme-core"
      data-testid={testId}
      style={STAGE_STYLE}
    >
      <SlideContent entry={entry} />
    </div>
  );
}

/**
 * The slides with what they report under their own IDs. A slide that failed
 * before it could render reports at once.
 */
export function slideEntries(
  slides: readonly DeckSlide[],
  {
    store,
    images,
    channel,
  }: { store: DatasetStore; images: ImageStore; channel: DeckChannel },
): SlideEntry[] {
  for (const slide of slides) {
    if ('error' in slide) channel.postError(slide.error, slide.id);
  }
  const data = bothLoaded(store, images);
  return slides.map((slide): SlideEntry => {
    const scoped = scopeDatasetStore(store);
    const scopedImages = scopeImageStore(images);
    return {
      slide,
      store: scoped,
      images: scopedImages,
      data,
      onReady: () =>
        channel.reportReady(
          {
            datasets: scoped.unavailableReads(),
            images: scopedImages.unavailableReads(),
          },
          slide.id,
        ),
      onError: (message) => channel.postError(message, slide.id),
    };
  });
}

/** A slide counts as rendered once it had its datasets and its images. */
function bothLoaded(store: DatasetStore, images: ImageStore): LoadState {
  return {
    subscribe: (listener) => {
      const stopData = store.subscribe(listener);
      const stopImages = images.subscribe(listener);
      return () => {
        stopData();
        stopImages();
      };
    },
    getSnapshot: () => ({
      loaded: store.getSnapshot().loaded && images.getSnapshot().loaded,
    }),
  };
}
