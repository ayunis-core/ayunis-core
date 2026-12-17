// Embedded content PowerPoint has no object for.
const EMBEDDED_TAGS = new Set(['video', 'iframe', 'object', 'embed']);

const MISSING_IMAGE = '[data-slide-image-missing]';

const CONNECTORS =
  'svg[data-slide-shape="line"], svg[data-slide-shape="arrow"]';

/**
 * A translation only moves the box, which its measured position already
 * shows. Tailwind rotates and scales with the `rotate` and `scale`
 * properties rather than `transform`.
 */
function onlyMoves(style: CSSStyleDeclaration): boolean {
  if (style.rotate !== 'none' || style.scale !== 'none') return false;
  if (style.transform === 'none') return true;
  const match = /^matrix\(([^)]+)\)$/.exec(style.transform);
  if (!match) return false;
  const [a, b, c, d] = match[1].split(',').map(Number);
  return a === 1 && b === 0 && c === 0 && d === 1;
}

// Rounding moves a box's content by a pixel or so.
const OVERFLOW_TOLERANCE = 2;

/**
 * A box that cuts off part of its content (text that doesn't fit, an
 * ellipsis) shows what PowerPoint can't: its native objects would show
 * everything.
 */
function cutsOffContent(element: Element, style: CSSStyleDeclaration): boolean {
  if (style.overflowX === 'visible' && style.overflowY === 'visible') {
    return false;
  }
  return (
    element.scrollWidth > element.clientWidth + OVERFLOW_TOLERANCE ||
    element.scrollHeight > element.clientHeight + OVERFLOW_TOLERANCE
  );
}

/** Why PowerPoint can't show the element as it is, so it becomes a picture. */
export type DrawnReason =
  | 'svg'
  | 'canvas'
  | 'embed'
  | 'missingImage'
  | 'filter'
  | 'clipPath'
  | 'mask'
  | 'blendMode'
  | 'textShadow'
  | 'gradientText'
  | 'transform'
  | 'clipped';

function effect(style: CSSStyleDeclaration): DrawnReason | null {
  if (style.filter !== 'none' || style.backdropFilter !== 'none') {
    return 'filter';
  }
  if (style.clipPath !== 'none') return 'clipPath';
  if (style.maskImage !== '' && style.maskImage !== 'none') return 'mask';
  if (style.mixBlendMode !== 'normal') return 'blendMode';
  if (style.textShadow !== 'none') return 'textShadow';
  if (style.backgroundClip === 'text') return 'gradientText';
  return onlyMoves(style) ? null : 'transform';
}

/** Null for an element the export can describe as PowerPoint objects. */
export function drawnReason(
  element: Element,
  style: CSSStyleDeclaration,
): DrawnReason | null {
  if (element.localName === 'svg') return 'svg';
  if (element.localName === 'canvas') return 'canvas';
  if (EMBEDDED_TAGS.has(element.localName)) return 'embed';
  if (element.matches(MISSING_IMAGE)) return 'missingImage';
  return effect(style) ?? (cutsOffContent(element, style) ? 'clipped' : null);
}

type ElementKind =
  'connector' | 'drawn' | 'chart' | 'picture' | 'table' | 'list' | 'box';

/**
 * How the export describes an element: a native line, a picture of the
 * element and everything in it, a native chart, picture, table or list, or
 * a box whose own painting and content are described one by one.
 */
export function elementKind(
  element: Element,
  style: CSSStyleDeclaration,
): ElementKind {
  if (element.matches(CONNECTORS)) return 'connector';
  if (drawnReason(element, style)) return 'drawn';
  if (element.matches('[data-slide-chart]')) return 'chart';
  if (element instanceof HTMLImageElement) return 'picture';
  if (element instanceof HTMLTableElement && style.display === 'table') {
    return 'table';
  }
  if (element.localName === 'ul' || element.localName === 'ol') return 'list';
  return 'box';
}

/**
 * A gradient or image background, or a shadow, is painted as a picture
 * behind the box's content, which stays native.
 */
export function hasDrawnBackground(style: CSSStyleDeclaration): boolean {
  return style.backgroundImage !== 'none' || style.boxShadow !== 'none';
}
