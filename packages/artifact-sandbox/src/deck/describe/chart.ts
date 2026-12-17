import type { ChartObject } from '../../slide-description';
import {
  registeredChart,
  type ChartInput,
  type ChartRow,
} from '../../slides/chart-registry';
import { chartPaletteColor } from '../../slides/design';
import { describeColor } from './colors';
import { contentInsets, insetBox, px, type ToStage } from './geometry';
import { fontFace } from './runs';

// A chart beyond these is drawn as a picture: PowerPoint's data sheet holds
// a column per series, and nobody edits thousands of points on a slide.
const MAX_CHART_SERIES = 50;
const MAX_CHART_CATEGORIES = 1000;

// Characters XML 1.0 can't hold; pptxgenjs writes chart text as it is.
// eslint-disable-next-line no-control-regex
const NOT_XML = /[\u0000-\u0008\u000B\u000C\u000E-\u001F\uFFFE\uFFFF]/g;

// Rows come from the slide's code, whatever their type says.
function cell(row: unknown, key: string): unknown {
  return typeof row === 'object' && row !== null
    ? (row as ChartRow)[key]
    : undefined;
}

function plainText(value: unknown): string {
  const text =
    typeof value === 'string' ||
    typeof value === 'number' ||
    typeof value === 'boolean'
      ? String(value)
      : '';
  return text.replace(NOT_XML, '');
}

/** A number as recharts plots it: numbers and numeric strings, else a gap. */
function chartValue(value: unknown): number | null {
  const number =
    typeof value === 'string' && value.trim() !== '' ? Number(value) : value;
  return typeof number === 'number' && Number.isFinite(number) ? number : null;
}

/** A CSS colour as `RRGGBB`, reading the design's `var(--slide-…)` from the chart. */
function hexColor(style: CSSStyleDeclaration, css: string): string | null {
  const variable = /^var\((--[\w-]+)\)$/.exec(css.trim());
  const value = variable ? style.getPropertyValue(variable[1]).trim() : css;
  return describeColor(value)?.hex ?? null;
}

function fitsPowerPoint({ rows, series }: ChartInput): boolean {
  return (
    rows.length > 0 &&
    rows.length <= MAX_CHART_CATEGORIES &&
    series.length > 0 &&
    series.length <= MAX_CHART_SERIES
  );
}

type Colors = (css: string) => string;

function chartSeries(
  chart: ChartInput,
  style: CSSStyleDeclaration,
  palette: (index: number) => string,
): ChartObject['series'] {
  const pie = chart.type === 'pie' || chart.type === 'doughnut';
  const series = pie ? chart.series.slice(0, 1) : chart.series;
  return series.map((entry, index) => ({
    name: plainText(entry.label),
    color: hexColor(style, entry.color) ?? palette(index),
    values: chart.rows.map((row) => chartValue(cell(row, entry.key))),
  }));
}

/** Axis titles, stacking and slice colours as far as the chart type has them. */
function typeOptions(chart: ChartInput, palette: (index: number) => string) {
  const pie = chart.type === 'pie' || chart.type === 'doughnut';
  return {
    sliceColors: pie ? chart.rows.map((_, index) => palette(index)) : [],
    // recharts stacks bars and areas, not lines.
    stacked: chart.stacked && chart.type !== 'line' && !pie,
    categoryTitle: pie ? null : plainText(chart.categoryTitle) || null,
    valueTitle: pie ? null : plainText(chart.valueTitle) || null,
  };
}

function chartText(style: CSSStyleDeclaration, color: Colors) {
  return {
    fontFace: fontFace(style.fontFamily),
    fontSize:
      px(style.getPropertyValue('--slide-small-size')) || px(style.fontSize),
    color: color('var(--slide-muted)'),
  };
}

/**
 * The `SlideChart` as a native chart with the data and design its props
 * give; null when the export draws it instead.
 */
export function describeChart(
  element: Element,
  toStage: ToStage,
): ChartObject | null {
  const chart = registeredChart(element);
  if (!chart || !fitsPowerPoint(chart)) return null;
  const style = getComputedStyle(element);
  const color: Colors = (css) => hexColor(style, css) ?? '000000';
  const palette = (index: number) => color(chartPaletteColor(index));
  return {
    kind: 'chart',
    box: insetBox(
      toStage(element.getBoundingClientRect()),
      contentInsets(style),
    ),
    type: chart.type,
    categories: chart.rows.map((row) => plainText(cell(row, chart.category))),
    series: chartSeries(chart, style, palette),
    ...typeOptions(chart, palette),
    legend: chart.legend,
    labels: chart.labels,
    text: chartText(style, color),
    labelColor: color('var(--slide-text)'),
    gridColor: color('var(--slide-border)'),
  };
}
