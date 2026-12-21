import type {
  DescribedColor,
  DescribedLine,
  ShapeObject,
  StageBox,
} from '../../slide-description';
import { describeColor, fade } from './colors';
import { px } from './geometry';

/** A box's own painting: its fill, its outline and the bars of borders on single sides. */
export interface BoxDecoration {
  readonly geometry: ShapeObject['geometry'];
  readonly radius: number;
  readonly fill: DescribedColor | null;
  readonly line: DescribedLine | null;
  readonly sideBars: readonly { box: StageBox; color: DescribedColor }[];
}

export const SIDES = ['Top', 'Right', 'Bottom', 'Left'] as const;
type Side = (typeof SIDES)[number];

export function borderOf(
  style: CSSStyleDeclaration,
  side: Side,
  opacity: number,
): DescribedLine | null {
  const width = px(
    style.getPropertyValue(`border-${side.toLowerCase()}-width`),
  );
  const kind = style.getPropertyValue(`border-${side.toLowerCase()}-style`);
  if (width <= 0 || kind === 'none' || kind === 'hidden') return null;
  const color = describeColor(
    style.getPropertyValue(`border-${side.toLowerCase()}-color`),
  );
  return color ? { color: fade(color, opacity), width } : null;
}

function sameLine(a: DescribedLine | null, b: DescribedLine | null): boolean {
  return (
    a !== null &&
    b !== null &&
    a.width === b.width &&
    a.color.hex === b.color.hex &&
    a.color.alpha === b.color.alpha
  );
}

function sideBar(box: StageBox, side: Side, width: number): StageBox {
  switch (side) {
    case 'Top':
      return { ...box, height: width };
    case 'Bottom':
      return { ...box, y: box.y + box.height - width, height: width };
    case 'Left':
      return { ...box, width };
    case 'Right':
      return { ...box, x: box.x + box.width - width, width };
  }
}

/** Whether CSS draws the box as an ellipse, a rounded or a plain rectangle. */
export function geometryOf(
  style: CSSStyleDeclaration,
  box: StageBox,
): Pick<BoxDecoration, 'geometry' | 'radius'> {
  const value = style.borderTopLeftRadius;
  const half = Math.min(box.width, box.height) / 2;
  const radius = value.endsWith('%')
    ? (px(value) / 100) * Math.min(box.width, box.height)
    : px(value);
  if (radius <= 0) return { geometry: 'rect', radius: 0 };
  const square = Math.abs(box.width - box.height) < 1;
  if (value.endsWith('%') && px(value) >= 50 && !square) {
    return { geometry: 'ellipse', radius: 0 };
  }
  if (radius >= half && square) return { geometry: 'ellipse', radius: 0 };
  return { geometry: 'roundRect', radius: Math.min(radius, half) };
}

/**
 * The box's solid background and borders. Four equal borders are the
 * shape's outline; a border on fewer sides, such as an accent bar on the
 * left, becomes a bar of its own. Null when the box paints nothing.
 */
export function boxDecoration(
  style: CSSStyleDeclaration,
  box: StageBox,
  opacity: number,
): BoxDecoration | null {
  const background = describeColor(style.backgroundColor);
  const fill = background ? fade(background, opacity) : null;
  const borders = SIDES.map((side) => borderOf(style, side, opacity));
  const uniform = borders.every((border) => sameLine(border, borders[0]));
  const sideBars = uniform
    ? []
    : SIDES.flatMap((side, index) => {
        const border = borders[index];
        return border
          ? [{ box: sideBar(box, side, border.width), color: border.color }]
          : [];
      });
  if (!fill && !uniform && sideBars.length === 0) return null;
  return {
    ...geometryOf(style, box),
    fill,
    line: uniform ? borders[0] : null,
    sideBars,
  };
}
