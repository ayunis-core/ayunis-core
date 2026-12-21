import { SLIDE_HEIGHT, SLIDE_WIDTH } from '../../protocol';
import type {
  DescribedColor,
  ShapeObject,
  StageBox,
} from '../../slide-description';
import type { BoxDecoration } from './box';
import type { DescribedText } from './text';

function coversStage(box: StageBox): boolean {
  return (
    box.x <= 1 &&
    box.y <= 1 &&
    box.x + box.width >= SLIDE_WIDTH - 1 &&
    box.y + box.height >= SLIDE_HEIGHT - 1
  );
}

/**
 * The solid colour of a box filling the stage that paints nothing else, for
 * the slide's background; null for any other box.
 */
export function stageFill(
  box: StageBox,
  decoration: BoxDecoration | null,
  text: DescribedText | null,
): DescribedColor | null {
  if (!decoration?.fill || text || decoration.line) return null;
  if (decoration.sideBars.length > 0 || decoration.fill.alpha < 1) return null;
  return coversStage(box) ? decoration.fill : null;
}

function barShape(bar: BoxDecoration['sideBars'][number]): ShapeObject {
  return {
    kind: 'shape',
    box: bar.box,
    geometry: 'rect',
    radius: 0,
    fill: bar.color,
    line: null,
    text: null,
  };
}

/** The box as a shape with its text, and the bars of single-side borders. */
export function boxShapes(
  box: StageBox,
  decoration: BoxDecoration | null,
  text: DescribedText | null,
): ShapeObject[] {
  if (!decoration) {
    return text
      ? [
          {
            kind: 'shape',
            box: text.box,
            geometry: 'rect',
            radius: 0,
            fill: null,
            line: null,
            text: text.text,
          },
        ]
      : [];
  }
  const bars = decoration.sideBars.map(barShape);
  if (!decoration.fill && !decoration.line && !text) return bars;
  const shape: ShapeObject = {
    kind: 'shape',
    box: text ? text.box : box,
    geometry: decoration.geometry,
    radius: decoration.radius,
    fill: decoration.fill,
    line: decoration.line,
    text: text ? text.text : null,
  };
  return [shape, ...bars];
}
