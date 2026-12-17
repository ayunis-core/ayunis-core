import {
  SLIDE_HEIGHT,
  SLIDE_WIDTH,
  type SandboxSlide,
  type SlideLayout,
} from '@ayunis/artifact-sandbox/srcdoc';

export const DECK_CHECK_VIEWPORT = {
  width: SLIDE_WIDTH,
  height: SLIDE_HEIGHT,
} as const;
export const DECK_CHECK_READY_TIMEOUT_MS = 15_000;
/** Keeps a check within the images a provider takes per request. */
export const MAX_DECK_CHECK_SCREENSHOTS = 4;

/** A slide the check renders, with its 1-based position in the version. */
export interface CheckedSlide extends SandboxSlide {
  readonly position: number;
}

/** Why the check renders the slides it does. */
export type SlideSelectionReason =
  'requested' | 'changed' | 'all' | 'unchanged';

export interface SlideSelection {
  readonly slides: readonly CheckedSlide[];
  readonly reason: SlideSelectionReason;
  /** Requested IDs the version doesn't have. */
  readonly unknownIds: readonly string[];
}

/** What the sandbox reported for one slide while the check rendered it. */
export interface SlideCheckRender {
  readonly rendered: boolean;
  readonly errors: readonly string[];
  /** Names the slide's first render read with `useData` and got no rows for. */
  readonly unavailableReads: readonly string[];
  /** Names the slide's first render showed with `SlideImage` and had no image for. */
  readonly unavailableImages: readonly string[];
  /** Null when the slide didn't render or its layout wasn't measured. */
  readonly layout: SlideLayout | null;
}

export interface DeckCheckRender {
  readonly slides: ReadonlyMap<string, SlideCheckRender>;
  /** Errors the sandbox couldn't name a slide for. */
  readonly deckErrors: readonly string[];
  /** False when slides rendered but the sandbox didn't answer the measurement. */
  readonly measured: boolean;
  /** The slides a screenshot was taken of, in order; null where it failed. */
  readonly screenshots: readonly {
    readonly slideId: string;
    readonly png: Blob | null;
  }[];
}
