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

export const ARTIFACT_DATASET_NAME_PATTERN = /^[A-Za-z][A-Za-z0-9_-]{0,63}$/;
