import { toCanvas } from 'html-to-image';
import { SLIDE_HEIGHT, SLIDE_WIDTH } from '../../protocol';
import type { RasterObject } from '../../slide-description';
import type { PendingDrawing } from './pending';

// Parts drawn whole, such as icons and charts, at twice the stage's
// resolution stay sharp on a 1920 × 1080 screen. Backgrounds are mostly
// gradients, which scale up smoothly and are large as PNGs.
const PIXEL_RATIO = { whole: 2, background: 1 } as const;

type StyleTarget = HTMLElement | SVGElement;

function isStyled(element: Element): element is StyleTarget {
  return element instanceof HTMLElement || element instanceof SVGElement;
}

/**
 * Hides everything on the stage except the parts to draw: a part drawn
 * whole shows with its content, a background without it. `visibility`
 * leaves the layout alone. Returns the function that undoes it.
 */
function showOnly(
  stage: HTMLElement,
  parts: readonly PendingDrawing[],
): () => void {
  const saved: { element: StyleTarget; css: string }[] = [];
  const set = (element: Element, properties: Record<string, string>) => {
    if (!isStyled(element)) return;
    saved.push({ element, css: element.style.cssText });
    for (const [name, value] of Object.entries(properties)) {
      element.style.setProperty(name, value, 'important');
    }
  };
  set(stage, { visibility: 'hidden' });
  for (const part of parts) {
    if (part.pass !== 'background') continue;
    for (const child of part.element.children)
      set(child, { visibility: 'hidden' });
  }
  for (const part of parts) {
    // Text directly in the box would still show; only the glyphs go transparent.
    const text: Record<string, string> =
      part.pass === 'background'
        ? { '-webkit-text-fill-color': 'transparent', 'text-shadow': 'none' }
        : {};
    set(part.element, { visibility: 'visible', ...text });
  }
  return () => {
    // An element changed twice gets its first saved style back last.
    for (const { element, css } of [...saved].reverse()) {
      element.style.cssText = css;
    }
  };
}

function crop(
  canvas: HTMLCanvasElement,
  part: PendingDrawing,
  ratio: number,
): string {
  const { x, y, width, height } = part.box;
  const piece = document.createElement('canvas');
  piece.width = Math.max(1, Math.round(width * ratio));
  piece.height = Math.max(1, Math.round(height * ratio));
  piece
    .getContext('2d')
    ?.drawImage(
      canvas,
      Math.round(x * ratio),
      Math.round(y * ratio),
      piece.width,
      piece.height,
      0,
      0,
      piece.width,
      piece.height,
    );
  return piece.toDataURL('image/png');
}

/**
 * A chart PowerPoint gets natively is hidden like everything else; leaving
 * its drawing out of the copy html-to-image makes saves most of the time
 * a slide with a chart takes. Its own box keeps its size, so nothing moves.
 */
function withoutNativeCharts(parts: readonly PendingDrawing[]) {
  const drawn = (chart: Element) =>
    parts.some((part) => part.pass === 'whole' && part.element.contains(chart));
  return (node: Node) => {
    const parent = node.parentElement;
    return !parent?.matches('[data-slide-chart]') || drawn(parent);
  };
}

/**
 * Draws the parts of one pass in a single picture of the stage, with
 * nothing else showing, and cuts each part out of it.
 */
async function drawPass(
  stage: HTMLElement,
  pass: PendingDrawing['pass'],
  all: readonly PendingDrawing[],
): Promise<Map<PendingDrawing, RasterObject>> {
  const drawn = new Map<PendingDrawing, RasterObject>();
  const parts = all.filter((part) => part.pass === pass);
  if (parts.length === 0) return drawn;
  const ratio = PIXEL_RATIO[pass];
  const restore = showOnly(stage, parts);
  let canvas: HTMLCanvasElement;
  try {
    canvas = await toCanvas(stage, {
      pixelRatio: ratio,
      width: SLIDE_WIDTH,
      height: SLIDE_HEIGHT,
      style: { transform: 'none' },
      filter: withoutNativeCharts(parts),
      // The sandbox has no web fonts, and reading every style sheet for
      // them on each drawing is slow.
      skipFonts: true,
    });
  } finally {
    restore();
  }
  for (const part of parts) {
    drawn.set(part, {
      kind: 'raster',
      box: part.box,
      src: crop(canvas, part, ratio),
    });
  }
  return drawn;
}

/**
 * The pictures of the parts PowerPoint has no object for. Backgrounds are
 * drawn apart from the parts drawn whole, so a picture of a card's gradient
 * doesn't also hold the icon on it.
 */
export async function drawParts(
  stage: HTMLElement,
  parts: readonly PendingDrawing[],
): Promise<Map<PendingDrawing, RasterObject>> {
  const backgrounds = await drawPass(stage, 'background', parts);
  const wholes = await drawPass(stage, 'whole', parts);
  return new Map([...backgrounds, ...wholes]);
}
