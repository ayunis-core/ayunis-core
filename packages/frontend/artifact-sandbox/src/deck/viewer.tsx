import {
  startTransition,
  useEffect,
  useState,
  useSyncExternalStore,
} from 'react';
import type { DeckNavigation } from '../protocol';
import { deckKeyAction, isTypingTarget } from './keys';
import { SlideStage, type SlideEntry } from './slide-stage';
import { SLIDE_STAGE_TEST_ID } from './stages';
import type { DeckViewStore } from './view-store';
import {
  THUMBNAIL_CLASS,
  useFitStage,
  useFitThumbnails,
  useKeepThumbnailInView,
  useNearbyThumbnails,
} from './viewer-layout';

type Navigate = (request: DeckNavigation) => void;

const THUMBNAIL_ID = 'data-thumbnail-id';

/** The app sets the inner document's language to its own. */
function inGerman(): boolean {
  return document.documentElement.lang.startsWith('de');
}

function useDeckKeys(presenting: boolean, navigate: Navigate): void {
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.defaultPrevented || event.altKey || event.ctrlKey) return;
      if (event.metaKey || isTypingTarget(event.target)) return;
      const action = deckKeyAction(event.key, presenting);
      if (!action) return;
      event.preventDefault();
      navigate(action);
    };
    document.addEventListener('keydown', onKeyDown);
    return () => document.removeEventListener('keydown', onKeyDown);
  }, [presenting, navigate]);
}

/**
 * The slides mounted on the main stage: the current one at once, its
 * neighbours after it, so flipping on is instant. A mounted slide stays, so
 * flipping back doesn't render it again.
 */
function useMountedSlides(
  entries: readonly SlideEntry[],
  current: number,
): ReadonlySet<string> {
  const currentId = entries.at(current)?.slide.id;
  const [mounted, setMounted] = useState<ReadonlySet<string>>(
    () => new Set(currentId === undefined ? [] : [currentId]),
  );
  let shown = mounted;
  if (currentId !== undefined && !mounted.has(currentId)) {
    shown = new Set([...mounted, currentId]);
    setMounted(shown);
  }
  useEffect(() => {
    const neighbours = [entries[current - 1], entries[current + 1]].flatMap(
      (entry) => (entry ? [entry.slide.id] : []),
    );
    startTransition(() =>
      setMounted((previous) =>
        neighbours.every((id) => previous.has(id))
          ? previous
          : new Set([...previous, ...neighbours]),
      ),
    );
  }, [entries, current]);
  return shown;
}

function Thumbnail({
  entry,
  position,
  isCurrent,
  isNear,
  label,
  navigate,
}: {
  readonly entry: SlideEntry;
  readonly position: number;
  readonly isCurrent: boolean;
  readonly isNear: boolean;
  readonly label: string;
  readonly navigate: Navigate;
}) {
  const id = entry.slide.id;
  return (
    <li className="ayunis-deck-thumbnail-item">
      <span className="ayunis-deck-thumbnail-number" aria-hidden>
        {position}
      </span>
      <div
        className={THUMBNAIL_CLASS}
        {...{ [THUMBNAIL_ID]: id }}
        data-current={isCurrent || undefined}
      >
        {isNear && (
          <div inert aria-hidden>
            <SlideStage entry={entry} />
          </div>
        )}
        <button
          type="button"
          className="ayunis-deck-thumbnail-select"
          aria-label={`${label} ${position}`}
          aria-current={isCurrent || undefined}
          data-testid="deck-thumbnail"
          onClick={() => navigate({ slideId: id })}
        />
      </div>
    </li>
  );
}

function Thumbnails({
  entries,
  current,
  hidden,
  navigate,
}: {
  readonly entries: readonly SlideEntry[];
  readonly current: number;
  readonly hidden: boolean;
  readonly navigate: Navigate;
}) {
  const [rail, setRail] = useState<HTMLElement | null>(null);
  const near = useNearbyThumbnails(rail, THUMBNAIL_ID);
  const listRef = useFitThumbnails();
  useKeepThumbnailInView(rail, current, hidden);
  const german = inGerman();
  return (
    <nav
      ref={setRail}
      className="ayunis-deck-rail"
      aria-label={german ? 'Folien' : 'Slides'}
      data-testid="deck-thumbnails"
    >
      <ol ref={listRef} className="ayunis-deck-thumbnails">
        {entries.map((entry, index) => (
          <Thumbnail
            key={entry.slide.id}
            entry={entry}
            position={index + 1}
            isCurrent={index === current}
            isNear={near.has(entry.slide.id)}
            label={german ? 'Folie' : 'Slide'}
            navigate={navigate}
          />
        ))}
      </ol>
    </nav>
  );
}

function CurrentSlide({
  entries,
  current,
}: {
  readonly entries: readonly SlideEntry[];
  readonly current: number;
}) {
  const mounted = useMountedSlides(entries, current);
  const fitRef = useFitStage();
  return (
    <main className="ayunis-deck-current">
      <div ref={fitRef} className="ayunis-deck-fit">
        <div className="ayunis-deck-current-frame">
          {entries.map((entry, index) =>
            mounted.has(entry.slide.id) ? (
              <section
                key={entry.slide.id}
                className="ayunis-deck-current-slide"
                data-slide-id={entry.slide.id}
                data-current={index === current || undefined}
                aria-hidden={index !== current || undefined}
                inert={index !== current}
              >
                <SlideStage entry={entry} testId={SLIDE_STAGE_TEST_ID} />
              </section>
            ) : null,
          )}
        </div>
      </div>
    </main>
  );
}

/**
 * The deck's viewer: the current slide large, beside thumbnails that are
 * small live copies of the slides. A thumbnail renders once it comes near
 * the visible part of the list. In presentation mode, only the current slide
 * shows, letterboxed. The app decides which slide is current; clicks and
 * keys here ask it with `deck-navigate`.
 */
export function DeckViewer({
  entries,
  view,
  navigate,
}: {
  readonly entries: readonly SlideEntry[];
  readonly view: DeckViewStore;
  readonly navigate: Navigate;
}) {
  const { slideId, presenting } = useSyncExternalStore(
    view.subscribe,
    view.getSnapshot,
  );
  const current = Math.max(
    0,
    entries.findIndex((entry) => entry.slide.id === slideId),
  );
  useDeckKeys(presenting, navigate);
  return (
    <div
      className="ayunis-deck-viewer"
      data-presenting={presenting || undefined}
      data-testid="deck-viewer"
    >
      <Thumbnails
        entries={entries}
        current={current}
        hidden={presenting}
        navigate={navigate}
      />
      <CurrentSlide entries={entries} current={current} />
    </div>
  );
}
