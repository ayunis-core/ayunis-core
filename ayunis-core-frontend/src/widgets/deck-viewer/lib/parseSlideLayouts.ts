import {
  DRAWN_PART_KINDS,
  type DrawnPartKind,
  type LayoutEdges,
  type SlideBoxOverflow,
  type SlideDrawnPart,
  type SlideLayout,
} from '@ayunis/artifact-sandbox/srcdoc';

// The sandbox runs the model's code, which can post anything: what reaches
// the model stays small.
const MAX_TEXTS = 3;
const MAX_OVERFLOWS = 5;
const MAX_DRAWN_PARTS = 12;
const MAX_TEXT_LENGTH = 120;

type Report = Record<string, unknown>;

function isReport(value: unknown): value is Report {
  return typeof value === 'object' && value !== null;
}

function size(value: unknown): number {
  return typeof value === 'number' && Number.isFinite(value) && value > 0
    ? Math.round(value)
    : 0;
}

function text(value: unknown): string | null {
  if (typeof value !== 'string' || value.trim() === '') return null;
  return value.length > MAX_TEXT_LENGTH
    ? `${value.slice(0, MAX_TEXT_LENGTH)}…`
    : value;
}

function edges(value: unknown): LayoutEdges {
  const edge = isReport(value) ? value : {};
  return {
    top: size(edge.top),
    right: size(edge.right),
    bottom: size(edge.bottom),
    left: size(edge.left),
  };
}

function texts(value: unknown): string[] {
  if (!Array.isArray(value)) return [];
  return value
    .map(text)
    .filter((item): item is string => item !== null)
    .slice(0, MAX_TEXTS);
}

function outside(value: unknown): SlideLayout['outside'] {
  if (!isReport(value)) return null;
  const found = {
    texts: texts(value.texts),
    graphics: size(value.graphics),
    beyond: edges(value.beyond),
  };
  return found.texts.length > 0 || found.graphics > 0 ? found : null;
}

function overflow(value: unknown): SlideBoxOverflow | null {
  if (!isReport(value)) return null;
  const overflowing = text(value.text);
  if (overflowing === null) return null;
  const box = isReport(value.box) ? value.box : {};
  return {
    text: overflowing,
    box: { width: size(box.width), height: size(box.height) },
    beyond: edges(value.beyond),
    clipped: value.clipped === true,
  };
}

function isDrawnPartKind(value: unknown): value is DrawnPartKind {
  return (DRAWN_PART_KINDS as readonly unknown[]).includes(value);
}

function drawnParts(value: unknown): SlideDrawnPart[] {
  if (!Array.isArray(value)) return [];
  return value
    .flatMap((part: unknown) =>
      isReport(part) && isDrawnPartKind(part.kind)
        ? [{ kind: part.kind, text: text(part.text) }]
        : [],
    )
    .slice(0, MAX_DRAWN_PARTS);
}

/** The `deck-measure-result` layouts of the slides the check rendered. */
export function parseSlideLayouts(
  value: unknown,
  slideIds: ReadonlySet<string>,
): Map<string, SlideLayout> {
  const layouts = new Map<string, SlideLayout>();
  if (!Array.isArray(value)) return layouts;
  for (const item of value) {
    if (!isReport(item) || typeof item.slideId !== 'string') continue;
    if (!slideIds.has(item.slideId) || layouts.has(item.slideId)) continue;
    const overflowing = Array.isArray(item.overflowing)
      ? item.overflowing
          .map(overflow)
          .filter((entry): entry is SlideBoxOverflow => entry !== null)
          .slice(0, MAX_OVERFLOWS)
      : [];
    layouts.set(item.slideId, {
      slideId: item.slideId,
      outside: outside(item.outside),
      overflowing,
      drawn: drawnParts(item.drawn),
    });
  }
  return layouts;
}
