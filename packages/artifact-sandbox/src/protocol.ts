export const SOURCE_ELEMENT_ID = '__jsx-source';

export const SANDBOX_FRAME_TEST_ID = 'jsx-artifact-sandbox';

export type ColorScheme = 'light' | 'dark';

/** One slide of a deck: its JSX module and the ID the messages name it by. */
export interface SandboxSlide {
  readonly id: string;
  readonly code: string;
}

/** A slide's stage: PowerPoint's 16:9 size (13.333 × 7.5 in) at 96 dpi. */
export const SLIDE_WIDTH = 1280;
export const SLIDE_HEIGHT = 720;

export type DatasetCell = string | number | boolean | null;

/** A dataset as the app hands it to the sandbox: one entry of `GET /artifacts/:id/data`. */
export interface SandboxDataset {
  readonly name: string;
  readonly status: 'available' | 'unavailable';
  readonly columns: readonly string[] | null;
  readonly rows: readonly (readonly DatasetCell[])[] | null;
}

/**
 * In deck mode, `jsx-ready` and `jsx-error` also carry the `slideId` they
 * belong to. A `jsx-error` without one came from code no slide can be named
 * for, such as a timer.
 */
export const SandboxMessageType = {
  /**
   * From the sandbox once the component rendered with its data:
   * `{ unavailableDatasets: string[] }`, the names it read without rows.
   */
  Ready: 'jsx-ready',
  /** From the sandbox: `{ message: string }`. */
  Error: 'jsx-error',
  /**
   * From the app: `{ pixelRatio?: number; maxHeight?: number }`. With
   * `maxHeight`, the image covers at least the viewport and at most that.
   */
  ExportPng: 'export-png',
  ExportPngResult: 'export-png-result',
  /** From the app: `{ scheme: 'light' | 'dark' }`. */
  ColorScheme: 'jsx-color-scheme',
  /** From the sandbox once it listens for data; the app answers with `jsx-data`. */
  DataRequest: 'jsx-data-request',
  /**
   * From the app: `{ datasets: SandboxDataset[] }`, the datasets of the shown
   * version, sent again whenever they change. A name not listed is unavailable.
   */
  Data: 'jsx-data',
} as const;
