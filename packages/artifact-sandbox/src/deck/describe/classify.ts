// Drawings and embedded content PowerPoint has no object for.
const DRAWN_TAGS = new Set([
  'svg',
  'canvas',
  'video',
  'iframe',
  'object',
  'embed',
]);

/**
 * Kit parts drawn as pictures for now: charts (AYC-2634 makes them native)
 * and the placeholder of a missing image.
 */
const DRAWN_PARTS = '[data-slide-chart], [data-slide-image-missing]';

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

function hasEffect(style: CSSStyleDeclaration): boolean {
  return (
    style.filter !== 'none' ||
    style.backdropFilter !== 'none' ||
    style.clipPath !== 'none' ||
    (style.maskImage !== '' && style.maskImage !== 'none') ||
    style.mixBlendMode !== 'normal' ||
    style.textShadow !== 'none' ||
    style.backgroundClip === 'text' ||
    !onlyMoves(style)
  );
}

function isDrawn(element: Element, style: CSSStyleDeclaration): boolean {
  return (
    DRAWN_TAGS.has(element.localName) ||
    element.matches(DRAWN_PARTS) ||
    hasEffect(style) ||
    cutsOffContent(element, style)
  );
}

type ElementKind = 'connector' | 'drawn' | 'picture' | 'table' | 'list' | 'box';

/**
 * How the export describes an element: a native line, a picture of the
 * element and everything in it, a native picture, table or list, or a box
 * whose own painting and content are described one by one.
 */
export function elementKind(
  element: Element,
  style: CSSStyleDeclaration,
): ElementKind {
  if (element.matches(CONNECTORS)) return 'connector';
  if (isDrawn(element, style)) return 'drawn';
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
