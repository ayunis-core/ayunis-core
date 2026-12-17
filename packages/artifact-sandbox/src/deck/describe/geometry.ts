import { SLIDE_WIDTH } from '../../protocol';
import type { StageBox, TextBody } from '../../slide-description';

export type Insets = TextBody['insets'];

/** Maps the browser's boxes to stage pixels, whatever scale the stage is shown at. */
export type ToStage = (rect: DOMRectReadOnly) => StageBox;

export function stageMapper(stage: HTMLElement): ToStage {
  const origin = stage.getBoundingClientRect();
  const scale = origin.width / SLIDE_WIDTH || 1;
  return (rect) => ({
    x: (rect.left - origin.left) / scale,
    y: (rect.top - origin.top) / scale,
    width: rect.width / scale,
    height: rect.height / scale,
  });
}

export function px(value: string): number {
  const parsed = parseFloat(value);
  return Number.isFinite(parsed) ? parsed : 0;
}

/** Padding plus border: where an element's content starts inside its box. */
export function contentInsets(style: CSSStyleDeclaration): Insets {
  return {
    top: px(style.paddingTop) + px(style.borderTopWidth),
    right: px(style.paddingRight) + px(style.borderRightWidth),
    bottom: px(style.paddingBottom) + px(style.borderBottomWidth),
    left: px(style.paddingLeft) + px(style.borderLeftWidth),
  };
}

export function insetBox(box: StageBox, insets: Insets): StageBox {
  return {
    x: box.x + insets.left,
    y: box.y + insets.top,
    width: Math.max(0, box.width - insets.left - insets.right),
    height: Math.max(0, box.height - insets.top - insets.bottom),
  };
}

export function unionBox(boxes: readonly StageBox[]): StageBox | null {
  if (boxes.length === 0) return null;
  const left = Math.min(...boxes.map((box) => box.x));
  const top = Math.min(...boxes.map((box) => box.y));
  const right = Math.max(...boxes.map((box) => box.x + box.width));
  const bottom = Math.max(...boxes.map((box) => box.y + box.height));
  return { x: left, y: top, width: right - left, height: bottom - top };
}

/** The boxes of the lines a range of text takes, without empty fragments. */
export function textBoxes(range: Range, toStage: ToStage): StageBox[] {
  return [...range.getClientRects()]
    .filter((rect) => rect.width > 0 && rect.height > 0)
    .map(toStage);
}

/**
 * The text's line boxes from its glyph boxes: CSS puts half the leading
 * above and below the glyphs of each line.
 */
export function lineExtent(
  boxes: readonly StageBox[],
  lineHeight: number | null,
): { top: number; bottom: number } | null {
  const union = unionBox(boxes);
  if (!union) return null;
  const glyphs = Math.min(...boxes.map((box) => box.height));
  const leading =
    lineHeight === null ? 0 : Math.max(0, (lineHeight - glyphs) / 2);
  return { top: union.y - leading, bottom: union.y + union.height + leading };
}

/** True when the boxes sit on one line. */
export function isSingleLine(boxes: readonly StageBox[]): boolean {
  if (boxes.length === 0) return true;
  const [first] = boxes;
  const middle = first.y + first.height / 2;
  return boxes.every((box) => box.y < middle && box.y + box.height > middle);
}
