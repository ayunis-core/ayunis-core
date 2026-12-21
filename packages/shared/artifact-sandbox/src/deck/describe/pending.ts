import { SLIDE_HEIGHT, SLIDE_WIDTH } from '../../protocol';
import type { StageBox } from '../../slide-description';
import type { ToStage } from './geometry';

/**
 * A part to draw as a picture once the walk is done: the element with all
 * it contains, or only its background and borders.
 */
export interface PendingDrawing {
  readonly kind: 'pending';
  readonly element: Element;
  readonly pass: 'whole' | 'background';
  readonly box: StageBox;
}

/** The comma-separated entries of a CSS list, keeping commas inside `rgb(…)`. */
function listEntries(value: string): string[] {
  const entries = [''];
  let depth = 0;
  for (const character of value) {
    if (character === '(') depth++;
    if (character === ')') depth--;
    if (character === ',' && depth === 0) entries.push('');
    else entries[entries.length - 1] += character;
  }
  return entries;
}

function lengths(value: string): number[] {
  return value
    .split(/[\s(),]/)
    .filter((token) => token.endsWith('px'))
    .map((token) => parseFloat(token))
    .filter(Number.isFinite);
}

/** How far shadows and filters paint past the box, in px. */
function paintReach(style: CSSStyleDeclaration): number {
  const shadows =
    style.boxShadow === 'none' ? [] : listEntries(style.boxShadow);
  const shadow = Math.max(
    0,
    ...shadows
      .filter((entry) => !entry.includes('inset'))
      .map((entry) => {
        const [x = 0, y = 0, blur = 0, spread = 0] = lengths(entry);
        return Math.max(Math.abs(x), Math.abs(y)) + blur + spread;
      }),
  );
  const filter =
    style.filter === 'none'
      ? 0
      : lengths(style.filter).reduce(
          (sum, length) => sum + Math.abs(length),
          0,
        );
  return shadow + filter;
}

/** The box with what its shadows and filters paint, cut to the stage. */
function paintedBox(box: StageBox, reach: number): StageBox {
  const left = Math.max(0, box.x - reach);
  const top = Math.max(0, box.y - reach);
  const right = Math.min(SLIDE_WIDTH, box.x + box.width + reach);
  const bottom = Math.min(SLIDE_HEIGHT, box.y + box.height + reach);
  return {
    x: left,
    y: top,
    width: Math.max(0, right - left),
    height: Math.max(0, bottom - top),
  };
}

/** Null when nothing of the element is on the stage. */
export function pendingDrawing(
  element: Element,
  style: CSSStyleDeclaration,
  pass: PendingDrawing['pass'],
  toStage: ToStage,
): PendingDrawing | null {
  const box = paintedBox(
    toStage(element.getBoundingClientRect()),
    paintReach(style),
  );
  if (box.width < 1 || box.height < 1) return null;
  return { kind: 'pending', element, pass, box };
}
