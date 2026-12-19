import { getNiceTickValues } from 'recharts';
import type { ChartInput } from './chart-registry';
import { AYUNIS_DESIGN } from './design';

// recharts' default tick line and the gap to its label, plus a little room.
const TICK_ROOM = 12;
// recharts' default number of value ticks.
const TICK_COUNT = 5;

let measureContext: CanvasRenderingContext2D | null | undefined;

function textWidth(text: string): number {
  const size = AYUNIS_DESIGN.fontSizes.small;
  measureContext ??= document.createElement('canvas').getContext('2d');
  if (!measureContext) return text.length * size * 0.6;
  measureContext.font = `${size}px ${AYUNIS_DESIGN.fonts.body}`;
  return measureContext.measureText(text).width;
}

function numbersOf(input: ChartInput, row: ChartInput['rows'][number]) {
  return input.series
    .map(({ key }) => Number(row[key]))
    .filter((value) => Number.isFinite(value));
}

/** The lowest and highest value the value axis has to reach, with zero. */
function valueExtent(input: ChartInput): [number, number] {
  const ends = input.rows.flatMap((row) => {
    const values = numbersOf(input, row);
    if (!input.stacked) return values;
    const sum = (part: number[]) => part.reduce((a, b) => a + b, 0);
    return [sum(values.filter((v) => v > 0)), sum(values.filter((v) => v < 0))];
  });
  return [Math.min(0, ...ends), Math.max(0, ...ends)];
}

function axisLabels(input: ChartInput, axis: 'value' | 'category'): string[] {
  if (axis === 'category') {
    return input.rows.map((row) => {
      const name = row[input.category];
      return typeof name === 'string' || typeof name === 'number'
        ? String(name)
        : '';
    });
  }
  return getNiceTickValues(valueExtent(input), TICK_COUNT, true).map(String);
}

/**
 * The width a y-axis needs for its tick labels. recharts' `width="auto"`
 * measures the labels with getBoundingClientRect, which on a stage scaled
 * down to fit its frame returns scaled-down widths, so the axis came out too
 * narrow and cut off the start of its labels.
 */
export function yAxisWidth(
  input: ChartInput,
  axis: 'value' | 'category',
): number {
  const widest = Math.max(0, ...axisLabels(input, axis).map(textWidth));
  return Math.ceil(widest + TICK_ROOM);
}
