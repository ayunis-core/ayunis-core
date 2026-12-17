import {
  Component,
  useLayoutEffect,
  useRef,
  type ComponentType,
  type CSSProperties,
  type ReactNode,
} from 'react';
import { createRoot } from 'react-dom/client';
import { scopeDatasetStore, type DatasetStore } from '../data/store';
import { DatasetStoreContext } from '../data/use-data';
import { describeError, type ParentChannel } from '../messages';
import { ReadySignal } from '../mount';
import { SLIDE_HEIGHT, SLIDE_WIDTH } from '../protocol';
import { AYUNIS_DESIGN, designVariables } from '../slides/design';
import { SLIDE_ERROR_TEST_ID, SLIDE_STAGE_TEST_ID } from './stages';

export type DeckSlide =
  | { readonly id: string; readonly component: ComponentType }
  | { readonly id: string; readonly error: string };

type DeckChannel = Pick<ParentChannel, 'postError' | 'reportReady'>;

interface SlideEntry {
  readonly slide: DeckSlide;
  /** Records the datasets this slide read without rows. */
  readonly store: DatasetStore;
  readonly onReady: () => void;
  readonly onError: (message: string) => void;
}

// `theme-core` restores the light theme values inside the stage, so kit
// components look the same on a slide whatever mode the app is in.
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

const FRAME_STYLE: CSSProperties = {
  position: 'relative',
  width: '100%',
  height: `calc(${SLIDE_HEIGHT}px * var(--slide-scale, 1))`,
  overflow: 'hidden',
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
  const { slide, store, onReady, onError } = entry;
  if ('error' in slide) return <SlideError message={slide.error} />;
  const SlideComponent = slide.component;
  return (
    <DatasetStoreContext.Provider value={store}>
      <SlideBoundary onError={onError}>
        <ReadySignal store={store} onReady={onReady}>
          <SlideComponent />
        </ReadySignal>
      </SlideBoundary>
    </DatasetStoreContext.Provider>
  );
}

/** Scales every stage to the deck's width without rendering the slides again. */
function useFitStages() {
  const ref = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    const slides = ref.current;
    if (!slides) return;
    const fit = () =>
      slides.style.setProperty(
        '--slide-scale',
        String(slides.clientWidth / SLIDE_WIDTH),
      );
    fit();
    const observer = new ResizeObserver(fit);
    observer.observe(slides);
    return () => observer.disconnect();
  }, []);
  return ref;
}

function Deck({ entries }: { readonly entries: readonly SlideEntry[] }) {
  const ref = useFitStages();
  return (
    <div className="ayunis-deck">
      <div ref={ref} className="ayunis-deck-slides">
        {entries.map((entry) => (
          <section
            key={entry.slide.id}
            className="ayunis-deck-slide"
            data-slide-id={entry.slide.id}
            style={FRAME_STYLE}
          >
            <div
              className="ayunis-slide-stage theme-core"
              data-testid={SLIDE_STAGE_TEST_ID}
              style={STAGE_STYLE}
            >
              <SlideContent entry={entry} />
            </div>
          </section>
        ))}
      </div>
    </div>
  );
}

/**
 * Renders the slides one below the other, each on its own 1280 × 720 stage
 * with its own error boundary. Every slide reports ready or its errors under
 * its own ID; a slide that failed before it could render reports at once.
 */
export function mountDeck(
  container: HTMLElement,
  slides: readonly DeckSlide[],
  { store, channel }: { store: DatasetStore; channel: DeckChannel },
): void {
  const entries = slides.map((slide): SlideEntry => {
    const scoped = scopeDatasetStore(store);
    return {
      slide,
      store: scoped,
      onReady: () => channel.reportReady(scoped.unavailableReads(), slide.id),
      onError: (message) => channel.postError(message, slide.id),
    };
  });
  for (const slide of slides) {
    if ('error' in slide) channel.postError(slide.error, slide.id);
  }
  createRoot(container).render(<Deck entries={entries} />);
}
