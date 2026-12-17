import type { DrawnPartKind, SlideDrawnPart } from '../../protocol';
import { drawnReason } from './classify';
import { stageMapper } from './geometry';
import type { PendingDrawing } from './pending';
import { walk, type WalkState } from './walk';

// What reaches the model stays short.
const MAX_PARTS = 12;
const MAX_TEXT_LENGTH = 60;

interface Part {
  readonly element: Element;
  readonly kind: DrawnPartKind;
}

function backgroundKind(style: CSSStyleDeclaration): DrawnPartKind {
  if (style.backgroundImage.includes('gradient(')) return 'gradient';
  return style.backgroundImage === 'none' ? 'shadow' : 'backgroundImage';
}

/**
 * The part a picture belongs to, as the slide's author would name it: a
 * chart or diagram as a whole rather than its pieces. Null for the
 * missing-image placeholder, which the check reports as a missing image.
 */
function wholePart(element: Element): Part | null {
  const reason = drawnReason(element, getComputedStyle(element));
  if (reason === 'missingImage') return null;
  const drawing = element.closest('.recharts-wrapper, .react-flow');
  if (drawing) {
    return {
      element: drawing,
      kind: drawing.matches('.react-flow') ? 'diagram' : 'chart',
    };
  }
  if (reason === null) {
    return element.matches('[data-slide-chart]')
      ? { element, kind: 'slideChart' }
      : null;
  }
  if (reason === 'svg') {
    return { element, kind: element.matches('.lucide') ? 'icon' : 'drawing' };
  }
  return { element, kind: reason };
}

function partOf(drawing: PendingDrawing): Part | null {
  if (drawing.pass === 'whole') return wholePart(drawing.element);
  const style = getComputedStyle(drawing.element);
  return { element: drawing.element, kind: backgroundKind(style) };
}

const TEXT_KINDS: ReadonlySet<DrawnPartKind> = new Set([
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
]);

function snippet(element: Element): string | null {
  const text = (element.textContent ?? '').replace(/\s+/g, ' ').trim();
  if (text === '') return null;
  return text.length > MAX_TEXT_LENGTH
    ? `${text.slice(0, MAX_TEXT_LENGTH)}…`
    : text;
}

/**
 * The parts of the slide the PowerPoint export would draw as pictures,
 * found by the same walk as the export, without drawing them.
 */
export function drawnParts(stage: HTMLElement): SlideDrawnPart[] {
  const state: WalkState = {
    toStage: stageMapper(stage),
    entries: [],
    background: null,
  };
  for (const child of stage.children) walk(child, state, 1);
  const parts = new Map<Element, DrawnPartKind>();
  for (const entry of state.entries) {
    if (entry.kind !== 'pending') continue;
    const part = partOf(entry);
    if (part && !parts.has(part.element)) parts.set(part.element, part.kind);
  }
  return [...parts].slice(0, MAX_PARTS).map(([element, kind]) => ({
    kind,
    text: TEXT_KINDS.has(kind) ? snippet(element) : null,
  }));
}
