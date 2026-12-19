import type {
  StageBox,
  TextBody,
  TextParagraph,
} from '../../slide-description';
import {
  contentInsets,
  insetBox,
  isSingleLine,
  lineExtent,
  textBoxes,
  unionBox,
  type Insets,
  type ToStage,
} from './geometry';
import {
  collectRuns,
  hasText,
  lineHeight,
  paragraphAlign,
  paragraphsFrom,
} from './runs';

// Rounding and anti-aliasing move boxes by a pixel or so.
const TOLERANCE = 3;

export interface DescribedText {
  /** The box the text is laid out in; `insets` are measured from it. */
  readonly box: StageBox;
  readonly text: TextBody;
  readonly embedded: readonly Element[];
}

interface Placement {
  readonly valign: TextBody['valign'];
  readonly insets: Insets;
  readonly align: TextParagraph['align'] | null;
}

function isFlexOrGrid(style: CSSStyleDeclaration): boolean {
  return /flex|grid/.test(style.display);
}

/**
 * Where the text sits in the box: centred or at the bottom as the browser
 * shows it, or at the top with the space above it added to the inset. In a
 * flex or grid box, a short text's alignment comes from where it sits too.
 */
function placeText(
  content: StageBox,
  text: { top: number; bottom: number; box: StageBox },
  insets: Insets,
  flex: boolean,
): Placement {
  const above = text.top - content.y;
  const below = content.y + content.height - text.bottom;
  const left = text.box.x - content.x;
  const right = content.x + content.width - (text.box.x + text.box.width);
  const centred = (a: number, b: number) =>
    a > TOLERANCE && Math.abs(a - b) <= TOLERANCE;
  let align: TextParagraph['align'] | null = null;
  if (flex && centred(left, right)) align = 'center';
  else if (flex && left > TOLERANCE && right <= TOLERANCE) align = 'right';
  if (centred(above, below)) return { valign: 'middle', insets, align };
  if (above > TOLERANCE && below <= TOLERANCE) {
    return { valign: 'bottom', insets, align };
  }
  return {
    valign: 'top',
    insets: { ...insets, top: insets.top + Math.max(0, above) },
    align,
  };
}

/**
 * The inline content `nodes` of `container` as a text box. When the nodes are
 * all the container holds, the box is the container's, with its padding as
 * insets; otherwise it spans the lines they take, across the container's
 * width.
 */
export function describeText(
  container: Element,
  nodes: readonly Node[],
  whole: boolean,
  { toStage, opacity }: { toStage: ToStage; opacity: number },
): DescribedText | null {
  const style = getComputedStyle(container);
  const collected = collectRuns(nodes, container, opacity);
  if (!hasText(collected.tokens)) return null;
  const range = document.createRange();
  range.setStartBefore(nodes[0]);
  range.setEndAfter(nodes[nodes.length - 1]);
  const boxes = textBoxes(range, toStage);
  const height = lineHeight(style);
  const extent = lineExtent(boxes, height);
  const textBox = unionBox(boxes);
  if (!extent || !textBox) return null;
  const border = toStage(container.getBoundingClientRect());
  const content = insetBox(border, contentInsets(style));
  const placement = whole
    ? placeText(
        content,
        { ...extent, box: textBox },
        contentInsets(style),
        isFlexOrGrid(style),
      )
    : { valign: 'top' as const, insets: noInsets(), align: null };
  const paragraphs = paragraphsFrom(collected.tokens, {
    align: placement.align ?? paragraphAlign(style),
    lineHeight: height,
    spaceBefore: 0,
    bullet: null,
  });
  return {
    box: whole
      ? border
      : { ...content, y: extent.top, height: extent.bottom - extent.top },
    text: {
      paragraphs,
      valign: placement.valign,
      insets: placement.insets,
      wrap: !isSingleLine(boxes),
    },
    embedded: collected.embedded,
  };
}

function noInsets(): Insets {
  return { top: 0, right: 0, bottom: 0, left: 0 };
}
