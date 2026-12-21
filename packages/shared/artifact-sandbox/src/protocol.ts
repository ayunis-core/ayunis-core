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

/** Where the viewer moves from the current slide. */
export type DeckStep = 'previous' | 'next' | 'first' | 'last';

/** What a deck's viewer asks the app for: a slide, a step, or to stop presenting. */
export type DeckNavigation =
  | { readonly slideId: string }
  | { readonly step: DeckStep }
  | { readonly exit: true };

/**
 * What a deck's viewer shows: the current slide, with the thumbnails beside
 * it, or alone and letterboxed while the app presents it full screen. A
 * slide ID the deck doesn't have shows the first slide.
 */
export interface DeckViewState {
  readonly slideId: string | null;
  readonly presenting: boolean;
}

export type DatasetCell = string | number | boolean | null;

/** A dataset as the app hands it to the sandbox: one entry of `GET /artifacts/:id/data`. */
export interface SandboxDataset {
  readonly name: string;
  readonly status: 'available' | 'unavailable';
  readonly columns: readonly string[] | null;
  readonly rows: readonly (readonly DatasetCell[])[] | null;
}

/**
 * An image of a deck as the app hands it to the sandbox: the bytes as a
 * `data:` URL, or null when the deck has no image of that name or it could
 * not be loaded.
 */
export interface SandboxImage {
  readonly name: string;
  readonly src: string | null;
}

/** How far something reaches past each edge of a box, in stage pixels. */
export interface LayoutEdges {
  readonly top: number;
  readonly right: number;
  readonly bottom: number;
  readonly left: number;
}

/** Text that doesn't fit the box it is in, although it is on the stage. */
export interface SlideBoxOverflow {
  /** The start of the text. */
  readonly text: string;
  readonly box: { readonly width: number; readonly height: number };
  readonly beyond: LayoutEdges;
  /** The box hides what doesn't fit; otherwise it runs over what follows. */
  readonly clipped: boolean;
}

/**
 * What a part of a slide the PowerPoint export draws as a picture is: a
 * chart drawn with recharts, a `SlideChart` it can't rebuild, a React
 * Flow diagram, an icon, another SVG drawing, a canvas, embedded content, a
 * box drawn whole for an effect or because it cuts off part of its content,
 * or the gradient, background image or shadow behind a box's content.
 */
export const DRAWN_PART_KINDS = [
  'chart',
  'slideChart',
  'diagram',
  'icon',
  'drawing',
  'canvas',
  'embed',
  'filter',
  'clipPath',
  'mask',
  'blendMode',
  'textShadow',
  'gradientText',
  'transform',
  'clipped',
  'gradient',
  'backgroundImage',
  'shadow',
] as const;

export type DrawnPartKind = (typeof DRAWN_PART_KINDS)[number];

export interface SlideDrawnPart {
  readonly kind: DrawnPartKind;
  /** The start of the text the part holds or lies behind; null without text. */
  readonly text: string | null;
}

/**
 * What a rendered slide's layout gets wrong, measured on its stage, and
 * what of it becomes a picture in PowerPoint.
 */
export interface SlideLayout {
  readonly slideId: string;
  /**
   * Content reaching past the stage, which cuts it off: the start of each
   * text, how many images, charts or other graphics, and how far it reaches
   * past each edge. Null when everything is on the stage.
   */
  readonly outside: {
    readonly texts: readonly string[];
    readonly graphics: number;
    readonly beyond: LayoutEdges;
  } | null;
  readonly overflowing: readonly SlideBoxOverflow[];
  /** The parts the PowerPoint export draws as pictures, in painting order. */
  readonly drawn: readonly SlideDrawnPart[];
}

/**
 * In deck mode, `jsx-ready` and `jsx-error` also carry the `slideId` they
 * belong to. A `jsx-error` without one came from code no slide can be named
 * for, such as a timer.
 */
export const SandboxMessageType = {
  /**
   * From the sandbox once the component rendered with its data:
   * `{ unavailableDatasets: string[] }`, the names it read without rows. A
   * deck's slide waits for the images as well and adds
   * `unavailableImages: string[]`, the names it showed no image for.
   */
  Ready: 'jsx-ready',
  /** From the sandbox: `{ message: string }`. */
  Error: 'jsx-error',
  /**
   * From the app: `{ pixelRatio?: number; maxHeight?: number; slideId?: string }`.
   * With `maxHeight`, the image covers at least the viewport and at most
   * that. With `slideId`, it is that slide's stage at 1280 × 720 times
   * `pixelRatio`, and the result names the slide.
   */
  ExportPng: 'export-png',
  /** `{ dataUrl: string } | { error: string }`, plus the request's `slideId`. */
  ExportPngResult: 'export-png-result',
  /** From the app, in deck mode: measure the rendered slides' layout. */
  MeasureSlides: 'deck-measure',
  /** `{ slides: SlideLayout[] }`, one per slide that rendered. */
  MeasureSlidesResult: 'deck-measure-result',
  /**
   * From the app, in deck mode: `{ slideId: string }`, describe that slide
   * as PowerPoint objects.
   */
  DescribeSlide: 'deck-describe',
  /** `{ slideId: string } & ({ slide: SlideDescription } | { error: string })`. */
  DescribeSlideResult: 'deck-describe-result',
  /**
   * From the app, to a deck's viewer: a `DeckViewState`. The app decides
   * which slide is shown; the viewer only asks with `deck-navigate`.
   */
  DeckView: 'deck-view',
  /** From a deck's viewer, after a click on a thumbnail or a key: a `DeckNavigation`. */
  DeckNavigate: 'deck-navigate',
  /** From the app: `{ scheme: 'light' | 'dark' }`. */
  ColorScheme: 'jsx-color-scheme',
  /**
   * From the sandbox once it listens for data; the app answers with
   * `jsx-data`, and for a deck with `deck-images` too.
   */
  DataRequest: 'jsx-data-request',
  /**
   * From the app: `{ datasets: SandboxDataset[] }`, the datasets of the shown
   * version, sent again whenever they change. A name not listed is unavailable.
   */
  Data: 'jsx-data',
  /**
   * From the app, to a deck: `{ images: SandboxImage[] }`, every image the
   * deck holds, sent again whenever they change. A name not listed is
   * unavailable.
   */
  Images: 'deck-images',
} as const;
