import { ArtifactType } from 'src/domain/artifacts/domain/value-objects/artifact-type.enum';

export const ARTIFACT_DEFAULT_LIST_LIMIT = 20;
export const ARTIFACT_MAX_LIST_LIMIT = 100;

/** Maximum allowed artifact content length in characters (~500 KB). */
export const ARTIFACT_MAX_CONTENT_LENGTH = 512_000;

/**
 * Dataset limits for JSX artifacts. A view loads every dataset of a version
 * in one response and hands it to the browser, so the per-artifact total is
 * what one dashboard may load.
 */
export const ARTIFACT_DATASET_LIMITS = {
  maxDatasets: 20,
  maxTotalBytes: 8_000_000,
  maxCells: 200_000,
  maxBytes: 4_000_000,
  maxInlineCells: 1_000,
  maxInlineBytes: 32_000,
} as const;

/** The artifact types whose code reads bound datasets with `useData`. */
export const DATASET_ARTIFACT_TYPES: ReadonlySet<ArtifactType> = new Set([
  ArtifactType.JSX,
  ArtifactType.DECK,
]);

export const ARTIFACT_DATASET_NAME_PATTERN = /^[A-Za-z][A-Za-z0-9_-]{0,63}$/;

/**
 * Image limits for decks. A deck's viewer loads every bound image when it
 * opens, and one call reads at most 16 chat images (the threads module's
 * reference-image limit), so a deck holds no more than that. A single image
 * is limited like a chat upload.
 */
export const ARTIFACT_IMAGE_LIMITS = {
  maxImages: 16,
  maxBytes: 10 * 1024 * 1024,
  maxTotalBytes: 50 * 1024 * 1024,
} as const;

/** The artifact types whose code shows bound images by name. */
export const IMAGE_ARTIFACT_TYPES: ReadonlySet<ArtifactType> = new Set([
  ArtifactType.DECK,
]);

/** The formats chat images can be read in; no SVG, which can carry script. */
export const ARTIFACT_IMAGE_CONTENT_TYPES: ReadonlySet<string> = new Set([
  'image/png',
  'image/jpeg',
  'image/webp',
]);

export const ARTIFACT_IMAGE_NAME_PATTERN = ARTIFACT_DATASET_NAME_PATTERN;

/**
 * Deck limits. A slide is one 1280 × 720 stage, so its code stays short;
 * `read_deck` returns whole slides, and a tool result holds about 30,000
 * characters.
 */
export const DECK_LIMITS = {
  maxSlides: 50,
  maxSlideCodeLength: 12_000,
} as const;

export const DECK_SLIDE_ID_PATTERN = /^[A-Za-z0-9_-]{1,64}$/;
