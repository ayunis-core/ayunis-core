import type { SandboxSlide } from '@ayunis/artifact-sandbox/srcdoc';
import type {
  CheckedSlide,
  SlideSelection,
} from '@/widgets/deck-viewer/model/deckCheck';

/**
 * The requested slides, or else the slides whose code differs from the
 * version before (all of them without one), in deck order. Slide IDs stay
 * the same across versions, and an untouched slide keeps its exact code.
 * A version that changed no slide's code may have changed the images or
 * data every slide shows, so then all slides are checked.
 */
export function selectCheckedSlides(
  slides: readonly SandboxSlide[],
  previous: readonly SandboxSlide[] | null,
  requestedIds: readonly string[] | undefined,
): SlideSelection {
  const positioned: CheckedSlide[] = slides.map((slide, index) => ({
    ...slide,
    position: index + 1,
  }));
  if (requestedIds !== undefined) {
    const requested = new Set(requestedIds);
    const known = new Set(slides.map(({ id }) => id));
    return {
      slides: positioned.filter(({ id }) => requested.has(id)),
      reason: 'requested',
      unknownIds: [...requested].filter((id) => !known.has(id)),
    };
  }
  if (previous === null) {
    return { slides: positioned, reason: 'all', unknownIds: [] };
  }
  const before = new Map(previous.map(({ id, code }) => [id, code]));
  const changed = positioned.filter(({ id, code }) => before.get(id) !== code);
  return changed.length > 0
    ? { slides: changed, reason: 'changed', unknownIds: [] }
    : { slides: positioned, reason: 'unchanged', unknownIds: [] };
}
