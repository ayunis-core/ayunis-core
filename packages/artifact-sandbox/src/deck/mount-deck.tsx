import { useLayoutEffect, useRef, type CSSProperties } from 'react';
import { createRoot } from 'react-dom/client';
import type { DatasetStore } from '../data/store';
import type { ImageStore } from '../images/store';
import type { ParentChannel } from '../messages';
import { SLIDE_HEIGHT, SLIDE_WIDTH } from '../protocol';
import {
  slideEntries,
  SlideStage,
  type DeckChannel,
  type DeckSlide,
  type SlideEntry,
} from './slide-stage';
import { SLIDE_STAGE_TEST_ID } from './stages';
import type { DeckViewStore } from './view-store';
import { DeckViewer } from './viewer';

const FRAME_STYLE: CSSProperties = {
  position: 'relative',
  width: '100%',
  height: `calc(${SLIDE_HEIGHT}px * var(--slide-scale, 1))`,
  overflow: 'hidden',
};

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
            <SlideStage entry={entry} testId={SLIDE_STAGE_TEST_ID} />
          </section>
        ))}
      </div>
    </div>
  );
}

/**
 * Renders a deck: in the viewer when `view` is given, otherwise every slide
 * one below the other, each on its own 1280 × 720 stage with its own error
 * boundary. Every slide reports ready or its errors under its own ID.
 */
export function mountDeck(
  container: HTMLElement,
  slides: readonly DeckSlide[],
  {
    store,
    images,
    channel,
    view,
  }: {
    store: DatasetStore;
    images: ImageStore;
    channel: DeckChannel & Pick<ParentChannel, 'navigate'>;
    view?: DeckViewStore;
  },
): void {
  const entries = slideEntries(slides, { store, images, channel });
  createRoot(container).render(
    view ? (
      <DeckViewer entries={entries} view={view} navigate={channel.navigate} />
    ) : (
      <Deck entries={entries} />
    ),
  );
}
