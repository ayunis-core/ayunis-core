import type {
  DeckNavigation,
  DeckStep,
  SandboxSlide,
} from '@ayunis/artifact-sandbox/srcdoc';

/** The slide the user last moved to, and where it was then. */
export interface ChosenSlide {
  readonly id: string;
  readonly position: number;
}

/**
 * The index of the slide to show: the chosen slide wherever it is now, or,
 * when a version doesn't have it, the slide at its position, or the last.
 */
export function currentSlideIndex(
  slides: readonly SandboxSlide[],
  chosen: ChosenSlide | null,
): number {
  if (slides.length === 0 || chosen === null) return 0;
  const index = slides.findIndex((slide) => slide.id === chosen.id);
  return index === -1 ? Math.min(chosen.position, slides.length - 1) : index;
}

/** The index a navigation leads to, or null when it leads nowhere. */
export function navigationTarget(
  slides: readonly SandboxSlide[],
  current: number,
  request: DeckNavigation,
): number | null {
  if ('exit' in request) return null;
  if ('slideId' in request) {
    const index = slides.findIndex((slide) => slide.id === request.slideId);
    return index === -1 ? null : index;
  }
  const last = slides.length - 1;
  if (last < 0) return null;
  switch (request.step) {
    case 'first':
      return 0;
    case 'last':
      return last;
    case 'previous':
      return Math.max(0, current - 1);
    case 'next':
      return Math.min(last, current + 1);
  }
}

const STEPS: readonly unknown[] = ['previous', 'next', 'first', 'last'];

function isStep(value: unknown): value is DeckStep {
  return STEPS.includes(value);
}

/** A `deck-navigate` message's request, or null when it isn't one. */
export function parseNavigation(data: {
  readonly slideId?: unknown;
  readonly step?: unknown;
  readonly exit?: unknown;
}): DeckNavigation | null {
  if (data.exit === true) return { exit: true };
  if (typeof data.slideId === 'string') return { slideId: data.slideId };
  if (isStep(data.step)) return { step: data.step };
  return null;
}
